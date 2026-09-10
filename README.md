# Fragments

Fragments is a back-end API built using Node.js and Express.

## Requirements

- Node.js 22 or later
- npm

## Install Dependencies

After cloning the repository, install the required dependencies:

```bash
npm install
```

## Run Lint

To check the source code for linting errors:

```bash
npm run lint
```

## Start the Server

To start the server normally:

```bash
npm start
```

The server will run at:

```text
http://localhost:8080
```

## Development Mode

To start the server in development mode with file watching and debug logging:

```bash
npm run dev
```

## Debug Mode

To start the server with the Node.js debugger enabled:

```bash
npm run debug
```

The debugger listens on port `9229`.

You can also use the **Debug via npm run debug** configuration in VS Code to start the server and debug the application using breakpoints.

## API

### Health Check

```text
GET /
```

Example:

```bash
curl localhost:8080
```

For formatted JSON output:

```bash
curl -s localhost:8080 | jq
```
