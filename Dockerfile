# Dockerfile for the Fragments Node.js microservice
FROM node:24.21.0-slim AS dependencies

WORKDIR /app

# Install reproducible production dependencies in a separate build stage
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24.21.0-slim AS runtime

# Image metadata
LABEL maintainer="SM Tausif <smtausif2000@gmail.com>"
LABEL description="Fragments node.js microservice"

# Environment variables
ENV PORT=8080
ENV NPM_CONFIG_LOGLEVEL=warn
ENV NPM_CONFIG_COLOR=false

# Application working directory
WORKDIR /app

# Copy package files and production dependencies from the build stage
COPY --from=dependencies /app/package.json /app/package-lock.json ./
COPY --from=dependencies /app/node_modules ./node_modules

# Copy application source code
COPY ./src ./src

# Copy HTPASSWD file for Basic Authentication
COPY ./tests/.htpasswd ./tests/.htpasswd

# Start the application
CMD ["npm", "start"]

# Document the application port
EXPOSE 8080
