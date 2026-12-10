# The doorbell: no dependencies, no data on disk.
FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json ./
COPY app.mjs ./
COPY lib ./lib
ENV PORT=8080 NODE_NO_WARNINGS=1
EXPOSE 8080
USER node
CMD ["node", "app.mjs"]
