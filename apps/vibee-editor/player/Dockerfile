FROM nginx:alpine
# The board first: it changes only with QUEEN_REF, so an app release reuses
# this layer instead of storing its 185 MB again.
COPY board/ /usr/share/nginx/html/queen/
COPY nginx.conf /etc/nginx/conf.d/default.conf
# A config nginx cannot read fails the build, before the live container stops.
RUN nginx -t
COPY dist/ /usr/share/nginx/html/
RUN find /usr/share/nginx/html -path /usr/share/nginx/html/queen -prune -o -exec chmod 755 {} +
EXPOSE 8080
