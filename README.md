# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

## Docker

Build the production image:

```sh
docker build -t noradoku .
```

Run the container on port 8080:

```sh
docker run --rm -p 8080:80 noradoku
```

The app will then be available at http://localhost:8080.

Example Docker Compose file:

```sh
cp docker-compose.example.yml docker-compose.yml
GITHUB_REPOSITORY_OWNER=your-github-username NORA_PORT=3000 docker compose up
```

If `NORA_PORT` is not set, Docker Compose will publish the app on port 8080.

## GitHub Actions

The repository includes a workflow at `.github/workflows/docker-image.yml` that builds the Docker image on pull requests and publishes it to GitHub Container Registry on pushes to the default branch and version tags.

Published image:

```text
ghcr.io/<github-owner>/noradoku:latest
```

To pull it locally:

```sh
docker pull ghcr.io/<github-owner>/noradoku:latest
```
