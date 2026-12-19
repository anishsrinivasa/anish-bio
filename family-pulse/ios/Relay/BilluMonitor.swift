import SwiftUI
import CoreBluetooth
import CoreLocation

@main
struct BilluMonitor: App {
    @StateObject private var relay = Relay()
    var body: some Scene {
        WindowGroup {
            NavigationStack {
                Form {
                    Section("Private server") {
                        TextField("https://your-server", text: $relay.origin)
                            .keyboardType(.URL).autocorrectionDisabled().textInputAutocapitalization(.never)
                        SecureField("Relay key", text: $relay.key)
                            .textInputAutocapitalization(.never).autocorrectionDisabled()
                    }.disabled(relay.heart || relay.position)
                    Section("Heart rate") {
                        Toggle("Share heart rate", isOn: Binding(get: {relay.heart}, set: relay.setHeart))
                            .disabled(!relay.ready && !relay.heart)
                        if relay.heart && relay.device == nil {
                            ForEach(relay.found, id: \.identifier) { item in
                                Button((item.name ?? "Monitor") + " · " + String(item.identifier.uuidString.prefix(6))) {
                                    relay.select(item)
                                }
                            }
                        }
                        Text(relay.hrStatus)
                    }
                    Section("Location") {
                        Toggle("Share my location", isOn: Binding(get: {relay.position}, set: relay.setLocation))
                            .disabled(!relay.ready && !relay.position)
                        Text(relay.geoStatus)
                        Text("Anyone signed in to this dashboard can see your latest coordinates. Updates may continue with the screen locked and use extra battery. Fixes expire after two minutes.").font(.footnote)
                    }
                    Text("Keep this app running. The relay key stays in memory. Re-enter it and restart sharing after relaunch.").font(.footnote)
                }.navigationTitle("billu monitor")
            }
        }
    }
}

final class Relay: NSObject, ObservableObject, CBCentralManagerDelegate, CBPeripheralDelegate, CLLocationManagerDelegate, URLSessionTaskDelegate {
    @Published var origin = ""
    @Published var key = ""
    @Published var heart = false
    @Published var position = false
    @Published var hrStatus = "Enable HR Broadcast in WHOOP first."
    @Published var geoStatus = "Off"
    @Published var found: [CBPeripheral] = []
    @Published var device: CBPeripheral?
    private var central: CBCentralManager?
    private let gps = CLLocationManager()
    private let service = CBUUID(string: "180D")
    private let measurement = CBUUID(string: "2A37")
    private var lastHR = Date.distantPast
    private var lastFix = Date.distantPast
    private var selected: UUID?
    private var generation = 0
    private lazy var client = URLSession(configuration: .ephemeral, delegate: self, delegateQueue: .main)
    var ready: Bool {
        guard let url = URLComponents(string: origin), url.scheme == "https",
              let host = url.host, !host.isEmpty, url.user == nil, url.password == nil,
              url.query == nil, url.fragment == nil, url.path.isEmpty else { return false }
        return key.count >= 24
    }
    override init() {
        super.init()
        gps.delegate = self
    }
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
    func send(_ endpoint: String, _ body: [String: Any], done: @escaping (Bool) -> Void) {
        guard ready, let url = URL(string: origin + "/api/" + endpoint) else { done(false); return }
        var request = URLRequest(url: url, timeoutInterval: 9)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer " + key, forHTTPHeaderField: "Authorization")
        request.httpBody = try? JSONSerialization.data(withJSONObject: body)
        client.dataTask(with: request) { _, response, _ in
            let ok = (response as? HTTPURLResponse)?.statusCode == 200
            DispatchQueue.main.async { done(ok) }
        }.resume()
    }
    func setHeart(_ on: Bool) {
        heart = on
        if !on {
            selected = nil
            central?.stopScan()
            if let d = device { central?.cancelPeripheralConnection(d) }
            device = nil
            found = []
            hrStatus = "Off"
        } else if let c = central { centralManagerDidUpdateState(c) }
        else { central = CBCentralManager(delegate: self, queue: .main) }
    }
    func centralManagerDidUpdateState(_ c: CBCentralManager) {
        guard heart else { return }
        guard c.state == .poweredOn else {
            device = nil
            found = []
            hrStatus = "Waiting for Bluetooth and permission."
            return
        }
        hrStatus = "Choose your WHOOP below. Keep it nearby."
        c.scanForPeripherals(withServices: [service])
        for item in c.retrieveConnectedPeripherals(withServices: [service]) { offer(item) }
    }
    func offer(_ d: CBPeripheral) {
        guard heart, device == nil else { return }
        if selected == d.identifier { select(d) }
        else if !found.contains(d) { found.append(d) }
    }
    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
                        advertisementData: [String: Any], rssi RSSI: NSNumber) { offer(peripheral) }
    func select(_ d: CBPeripheral) {
        selected = d.identifier
        device = d
        central?.stopScan()
        d.delegate = self
        hrStatus = "Connecting…"
        central?.connect(d)
    }
    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        guard heart, peripheral == device else { return }
        peripheral.discoverServices([service])
    }
    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral,
                        error: Error?) {
        guard heart, peripheral == device else { return }
        hrStatus = "Reconnecting…"
        central.connect(peripheral)
    }
    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral,
                        error: Error?) {
        guard heart, peripheral == device else { return }
        device = nil
        selected = nil
        centralManagerDidUpdateState(central)
    }
    func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) {
        guard heart, p == device else { return }
        guard let s = p.services?.first(where: {$0.uuid == service}) else {
            hrStatus = "No HR service. Check broadcast and restart sharing."
            return
        }
        p.discoverCharacteristics([measurement], for: s)
    }
    func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor s: CBService, error: Error?) {
        guard heart, p == device else { return }
        guard let ch = s.characteristics?.first(where: {$0.uuid == measurement}) else {
            hrStatus = "No HR measurement. Restart sharing."
            return
        }
        p.setNotifyValue(true, for: ch)
    }
    func peripheral(_ p: CBPeripheral, didUpdateNotificationStateFor ch: CBCharacteristic, error: Error?) {
        if heart && p == device { hrStatus = ch.isNotifying ? "Waiting for a reading…" : "Subscription failed." }
    }
    func peripheral(_ p: CBPeripheral, didUpdateValueFor ch: CBCharacteristic, error: Error?) {
        guard heart, p == device, error == nil, ch.uuid == measurement, let raw = ch.value else { return }
        let b = Array(raw)
        guard b.count >= 2, b[0] & 6 != 4, Date().timeIntervalSince(lastHR) >= 5 else { return }
        var bpm = Int(b[1])
        if b[0] & 1 != 0 {
            guard b.count >= 3 else { return }
            bpm += Int(b[2]) << 8
        }
        guard (1...300).contains(bpm) else { return }
        lastHR = Date()
        send("reading", ["bpm": bpm, "t": millis(lastHR)]) { ok in
            if self.heart { self.hrStatus = ok ? "Sent · \(bpm) bpm" : "Upload failed. Check key and connection." }
        }
    }
    func millis(_ date: Date) -> Int { Int(date.timeIntervalSince1970 * 1000) }
    func setLocation(_ on: Bool) {
        generation += 1
        let version = generation
        position = on
        if on {
            lastFix = .distantPast
            if gps.authorizationStatus == .notDetermined { gps.requestWhenInUseAuthorization() }
            else { locationManagerDidChangeAuthorization(gps) }
        } else {
            gps.stopUpdatingLocation()
            gps.allowsBackgroundLocationUpdates = false
            geoStatus = "Off · clearing shared fix…"
            send("location", ["stop": true, "t": millis(Date())]) { ok in
                if self.generation == version {
                    self.geoStatus = ok ? "Off · cleared" : "Off · previous fix expires within two minutes."
                }
            }
        }
    }
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard position else { return }
        switch manager.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse:
            manager.desiredAccuracy = kCLLocationAccuracyNearestTenMeters
            manager.pausesLocationUpdatesAutomatically = false
            manager.allowsBackgroundLocationUpdates = true
            manager.showsBackgroundLocationIndicator = true
            manager.startUpdatingLocation()
            geoStatus = "Waiting for GPS…"
        case .denied, .restricted:
            setLocation(false)
            geoStatus = "Off · enable location in Settings."
        default: break
        }
    }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard position, let f = locations.last, f.horizontalAccuracy >= 0,
              abs(f.timestamp.timeIntervalSinceNow) < 30, f.timestamp.timeIntervalSince(lastFix) >= 15 else { return }
        lastFix = f.timestamp
        let version = generation
        send("location", ["t": millis(f.timestamp), "lat": f.coordinate.latitude,
                          "lon": f.coordinate.longitude, "accuracy": f.horizontalAccuracy]) { ok in
            if self.generation == version {
                self.geoStatus = ok ? "Shared at " + f.timestamp.formatted(date: .omitted, time: .standard) : "Upload failed."
            }
        }
    }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        if position { geoStatus = "Waiting for location signal." }
    }
}
