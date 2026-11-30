# ===== Giai doan 1: build file .jar bang Maven + JDK 21 =====
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build

# Tai thu vien truoc (tach layer de lan build sau nhanh hon khi chi sua code)
COPY pom.xml .
RUN mvn -B -q dependency:go-offline

COPY src ./src
RUN mvn -B -q -DskipTests package

# ===== Giai doan 2: image chay that, chi can JRE 21 =====
FROM eclipse-temurin:21-jre
WORKDIR /app

# Cai dat tzdata de dong bo mui gio Viet Nam (GMT+7)
RUN apt-get update && apt-get install -y --no-install-recommends tzdata && rm -rf /var/lib/apt/lists/*
ENV TZ=Asia/Ho_Chi_Minh

# Chay bang user thuong, khong dung root
RUN useradd --system --uid 1001 appuser
COPY --from=build /build/target/*.jar app.jar
USER appuser

EXPOSE 8080
# Gioi han heap theo RAM cua container va dam bao mui gio JVM la Asia/Ho_Chi_Minh
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -Duser.timezone=Asia/Ho_Chi_Minh"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
