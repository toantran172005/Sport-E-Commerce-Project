proxy_pass http://backend:8080;
proxy_http_version 1.1;
proxy_set_header Connection "";
# Giu nguyen Host (kem cong) de backend thay dung origin cua trinh duyet
proxy_set_header Host $http_host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
# Chi nginx nen (gzip) de co the cache ban chua nen va khong nen 2 lan
proxy_set_header Accept-Encoding "";
proxy_connect_timeout 5s;
proxy_read_timeout 60s;
