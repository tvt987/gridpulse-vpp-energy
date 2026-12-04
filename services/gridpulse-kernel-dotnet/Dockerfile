# syntax=docker/dockerfile:1
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY GridPulseKernel.sln ./
COPY src/GridPulse.Core/GridPulse.Core.csproj src/GridPulse.Core/
COPY src/GridPulse.Api/GridPulse.Api.csproj src/GridPulse.Api/
COPY tests/GridPulse.Tests/GridPulse.Tests.csproj tests/GridPulse.Tests/
RUN dotnet restore GridPulseKernel.sln

COPY . .
RUN dotnet test GridPulseKernel.sln -c Release --no-restore
RUN dotnet publish src/GridPulse.Api/GridPulse.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "GridPulse.Api.dll"]
