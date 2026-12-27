# syntax=docker/dockerfile:1
# The OlaVet API as a container image (deployed to Render; see docs/deployment.md).
#
#   docker build -t olavet-api .
#   docker run -p 8080:8080 -e ConnectionStrings__DefaultConnection=... -e JwtSettings__SecretKey=... olavet-api
#
# Two stages: the SDK image builds and publishes; the runtime image only runs. The runtime is Ubuntu "chiseled":
# no shell or package manager, a non-root user by default, and (in -extra) the ICU and time-zone data the app
# needs (the clinic's time zone, Asia/Karachi).

FROM mcr.microsoft.com/dotnet/sdk:10.0-noble AS build
WORKDIR /src

# Restore first, from the project files and lock files only, so this layer is reused until a dependency changes.
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY OlaVet.Domain/*.csproj OlaVet.Domain/packages.lock.json OlaVet.Domain/
COPY OlaVet.Application/*.csproj OlaVet.Application/packages.lock.json OlaVet.Application/
COPY OlaVet.Infrastructure/*.csproj OlaVet.Infrastructure/packages.lock.json OlaVet.Infrastructure/
COPY OlaVet.API/*.csproj OlaVet.API/packages.lock.json OlaVet.API/
RUN dotnet restore OlaVet.API/OlaVet.API.csproj --locked-mode

COPY OlaVet.Domain/ OlaVet.Domain/
COPY OlaVet.Application/ OlaVet.Application/
COPY OlaVet.Infrastructure/ OlaVet.Infrastructure/
COPY OlaVet.API/ OlaVet.API/
RUN dotnet publish OlaVet.API/OlaVet.API.csproj --configuration Release --no-restore --output /app \
    -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled-extra AS runtime
WORKDIR /app
COPY --from=build /app .

# Listens on 8080 as the non-root "app" user (the image's defaults). Production unless told otherwise.
# Workstation GC (gcServer=0) keeps memory low on a small instance (Render's free plan has 512 MB).
ENV ASPNETCORE_HTTP_PORTS=8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_gcServer=0
EXPOSE 8080
USER app

ENTRYPOINT ["dotnet", "OlaVet.API.dll"]
