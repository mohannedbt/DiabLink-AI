FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production TZ=Africa/Tunis PORT=3000 DATA_DIR=/data REFERENCE_DIR=/data/reference
# the server runs through tsx and imports vite, so dev dependencies are needed at runtime
COPY package.json package-lock.json ./
RUN npm ci --include=dev --legacy-peer-deps --ignore-scripts
COPY . .
RUN npm run build
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "-c", "if [ \"$SEED_DEMO\" = \"1\" ]; then npm run seed; fi; npm start"]
