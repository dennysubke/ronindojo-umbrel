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
RUN /bin/sh /build-recipe/offer-source.sh /upstream/roninui
RUN pnpm typecheck && pnpm test && pnpm lint:agent && pnpm build && test -f .output/server/index.mjs

# The release contains JavaScript, static assets and their runtime dependencies.
# Build once, then launch it under the native Node image on each Umbrel device.
FROM build AS package
RUN /bin/sh /build-recipe/package-runtime.sh /upstream/roninui /release

FROM scratch AS store-runtime
COPY --from=package /release/ /

FROM node:24.22.0-bookworm-slim@sha256:91acba91b842bec0bf7ea6f5e09c644c7ccad72c4996ed9616d861d1c7cd60d4
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8470 USE_REAL_DATA=true
LABEL org.opencontainers.image.title="RoninDojo for Umbrel" \
      org.opencontainers.image.source="https://github.com/dennysubke/roninui-umbrel" \
      org.opencontainers.image.licenses="AGPL-3.0"
COPY --from=package /release/ /release/
USER 1000:1000
EXPOSE 8470
ENTRYPOINT ["/bin/sh", "/release/launch"]
