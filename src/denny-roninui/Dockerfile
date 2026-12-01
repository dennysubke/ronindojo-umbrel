# syntax=docker/dockerfile:1
FROM node:24.22.0-bookworm-slim@sha256:91acba91b842bec0bf7ea6f5e09c644c7ccad72c4996ed9616d861d1c7cd60d4 AS build
RUN npm install --global pnpm@12.12.1

WORKDIR /upstream
# git archive of the original project at ad6398b5b32838d54ff65365c32d666b60cb7797 (LICENSE + roninui).
COPY upstream-v3.1.0.tar.gz /tmp/roninui-upstream.tar.gz
RUN echo "56a6f66e04d8b559d3ac6cfce1f46643bf9f797e2882daba4c5131883fe8d058  /tmp/roninui-upstream.tar.gz" | sha256sum --check && \
    tar -xzf /tmp/roninui-upstream.tar.gz -C /upstream && rm /tmp/roninui-upstream.tar.gz
ENV CI=true
WORKDIR /upstream/roninui
RUN pnpm install --frozen-lockfile

COPY . /build-recipe
RUN /bin/sh /build-recipe/apply-overlay.sh /upstream/roninui
# Offer the corresponding modified source and its build recipe with the UI.
RUN mkdir -p /source/roninui && \
    tar --exclude=node_modules --exclude=.output --exclude=.tanstack -cf - . | tar -C /source/roninui -xf - && \
    cp /upstream/LICENSE /source/ && cp -R /build-recipe /source/ && \
    tar -C /source -czf public/source.tar.gz LICENSE roninui build-recipe
RUN pnpm typecheck && pnpm test && pnpm lint:agent && pnpm build && test -f .output/server/index.mjs

FROM build AS production-deps
RUN pnpm prune --prod --ignore-scripts --yes

FROM node:24.22.0-bookworm-slim@sha256:91acba91b842bec0bf7ea6f5e09c644c7ccad72c4996ed9616d861d1c7cd60d4
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8470 USE_REAL_DATA=true
LABEL org.opencontainers.image.title="RoninUI for Umbrel" \
      org.opencontainers.image.source="https://github.com/dennysubke/dennys-umbrel-app-store" \
      org.opencontainers.image.licenses="AGPL-3.0"
COPY --from=build /upstream/LICENSE ./LICENSE
COPY --from=build /upstream/roninui/.output ./.output
COPY --from=production-deps /upstream/roninui/node_modules ./node_modules
USER 1000:1000
EXPOSE 8470
CMD ["node", ".output/server/index.mjs"]
