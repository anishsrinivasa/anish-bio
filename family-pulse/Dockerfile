FROM node:24-alpine
WORKDIR /app
COPY server.mjs whoop.mjs ./
COPY web ./web
RUN mkdir data && chown node:node data
USER node
ENV HOST=0.0.0.0
EXPOSE 3030
CMD ["node","server.mjs"]
