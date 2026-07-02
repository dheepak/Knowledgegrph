FROM directus/directus:11

# Bundle platform config + custom extensions into the image.
# In local dev the extensions dir is volume-mounted instead (see docker-compose.yml).
USER root
COPY directus.config.js /directus/directus.config.js
COPY extensions /directus/extensions
RUN chown -R node:node /directus/directus.config.js /directus/extensions
USER node

ENV CONFIG_PATH=/directus/directus.config.js

EXPOSE 8055
