<h1 align="center">
  <img src="public/banner.png" />
</h1>
<p>
Dockyard is a modern, fast, and user-friendly Docker client for Linux, macOS and Windows. Built with Rust + Tauri and React.js, Dockyard offers a polished interface for managing containers, images, volumes and networks.
</p>



<div align="center">

![GitHub Release](https://img.shields.io/github/v/release/ropali/dockyard)
[![release](https://github.com/ropali/dockyard/actions/workflows/release.yml/badge.svg)](https://github.com/ropali/dockyard/actions/workflows/release.yml)
[![built_with-Rust](https://img.shields.io/badge/built_with-Rust-dca282.svg?style=flat-square)](https://www.rust-lang.org/)

</div>


<div align="center">

[![Debian Support](https://img.shields.io/badge/Debian-E95420?style=for-the-badge&logo=debian&logoColor=white)](https://github.com/ropali/dockyard/releases) 
[![Fedora Support](https://img.shields.io/badge/fedora-0078D6?style=for-the-badge&logo=fedora&logoColor=white)](https://github.com/ropali/dockyard/releases) 
[![AppImage Support](https://img.shields.io/badge/AppImage-647d88?style=for-the-badge&logo=appian&logoColor=white)](https://github.com/ropali/dockyard/releases)
[![MacOS Support](https://img.shields.io/badge/Macos-adb8c5?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/ropali/dockyard/releases)
[![Windows Support](https://img.shields.io/badge/windows-00A3EE?style=for-the-badge&logo=compilerexplorer&logoColor=white)](https://github.com/ropali/dockyard/releases) 



</div>





## Key Features

- **Intuitive UI**: A clean master-detail interface designed for both beginners and advanced users.
- **Container Management**: Inspect, start, stop, restart and remove containers with just a few clicks.
- **Multi-select Actions**: Select multiple containers or volumes to delete them in bulk.
- **Docker Image Tagging**: Select one or more images and add Docker repository tags.
- **Real-time Stats**: Monitor CPU, memory, block I/O and network usage with live, theme-aware charts.
- **Container Inspector**: Browse configuration JSON with search, and inspect processes, environment variables and layer history.
- **Docker Compose Integration**: Containers created with Docker Compose are automatically grouped by project and displayed in collapsible groups.
- **Terminal inside container**: Open a shell inside a container using any supported terminal app installed on your system.
- **Log Viewer**: Integrated log viewer for real-time container logs with search, wrap and scroll controls.
- **Custom Docker Connections**: Connect to local or remote Docker daemons over Unix sockets, TCP, SSH, named pipes and TLS.
- **Volumes and Networks**: Inspect volumes, attached containers and Docker network configuration.
- **Multi Themes**: Many themes to choose from, with the interface adapting to the selected theme.
- **Fast and Lightweight**: Built with Rust for speed, reliability and a small release footprint.

## Screenshots

![Containers](https://i.ibb.co/W4f5fSyf/swash-2026-12-30-20-08-17.png")
![Terminal](https://i.ibb.co/BHJVqkFK/terminal-2026-12-31-12-54-33.png)
![Images](https://i.ibb.co/HTZkRcBF/swash-2026-12-30-20-08-56-copy.png)


## Installation

### Prerequisites

- Linux, macOS or Windows
- [Tauri prerequisites](https://tauri.app/start/prerequisites/) (for development and building from source)
- Docker >=27.1.1 installed and running
- Node.js >= v20.11.1 (for development and building from source)
- Rust >= 1.79.0 (for building from source)
- On Linux, the OpenSSL runtime library is required (for updater TLS; install `libssl-dev` when building from source)
- An SSH client (`ssh`) is required when using `ssh://` Docker hosts on Linux and macOS

### Install Dockyard

You can download the latest release from [GitHub Releases](https://github.com/ropali/dockyard/releases) and install it using the following commands:

#### Using .deb file (Debian/Ubuntu)
```bash
# Download the latest .deb package
wget https://github.com/ropali/dockyard/releases/download/vX.Y.Z/dockyard_X.Y.Z_amd64.deb

# Install the package
sudo dpkg -i dockyard_X.Y.Z_amd64.deb

# If there are missing dependencies, run
sudo apt-get install -f
```

#### Using .rpm file (Fedora/RHEL)
```bash
# Download the latest .rpm package
wget https://github.com/ropali/dockyard/releases/download/vX.Y.Z/dockyard-X.Y.Z-1.x86_64.rpm

# Install the package
sudo dnf install ./dockyard-X.Y.Z-1.x86_64.rpm
```

#### Using AppImage file
```bash
# Download the latest release
wget https://github.com/ropali/dockyard/releases/download/vX.Y.Z/dockyard_X.Y.Z_amd64.AppImage

# Make it executable
chmod +x dockyard_X.Y.Z_amd64.AppImage

# Run Dockyard
./dockyard_X.Y.Z_amd64.AppImage
```

Windows (`.msi`/`.exe`) and macOS (`.dmg`) installers are available on the [Releases](https://github.com/ropali/dockyard/releases) page.

#### MacOS Installation Issue
> [!NOTE]
> 
> Due to Apple's security policies, software without developer certification cannot be installed directly. To bypass this restriction, follow these steps:
> 
> - Click the Cancel button
> 
> - Go to System Preferences -> Security & Privacy
>
> - Click Open Anyway, and then click Open in the pop-up window. 
>
> If your system version is higher, you may not find the above options on the Security & Privacy page, or it may prompt that the file is damaged when you start it. then, you can bypass via terminal:
>
> - Open the terminal and execute the following command to authorize.
>
>```bash
>sudo xattr -d com.apple.quarantine /Applications/dockyard.app/
>```
>


### Build from Source

To build Dockyard from source, follow these steps:

```bash
# Clone the repository
git clone https://github.com/ropali/dockyard.git
cd dockyard

# Install frontend dependencies
yarn install

# Build release bundles
yarn tauri build
```

## Usage

Dockyard is designed to be simple and intuitive. Once installed, launch the application and start managing your Docker containers, images, volumes, and networks.

- **Select and bulk delete**: Click **Select** in the Containers or Volumes header, choose items (or use **Select all**), then use **Delete selected**.
- **Tag Docker images**: Click **Select** in the Images header, choose one or more images, then click **Tag** to add a new Docker repository tag.
- **Container terminal**: Choose your preferred terminal in Settings. Dockyard automatically detects supported terminals installed on your system.
- **Custom Docker host**: In Settings, enter a socket or daemon URL to connect to another Docker daemon. Leave it empty to use the default Docker socket or context.
- **Inspect and search**: Open any container, image, volume or network to inspect its configuration. The JSON inspector supports search with next/previous match navigation.
- **Themes**: Pick any of the built-in themes in Settings. The interface, logs and charts follow the active theme.

### Custom Docker Connections

Configure a custom Docker host under **Settings → Docker connection**:

- `unix:///var/run/docker.sock` or a bare path like `/var/run/docker.sock` — Unix socket
- `tcp://192.168.1.10:2375` or `http://192.168.1.10:2375` — unencrypted TCP
- `https://server:2376` — TLS (certs are read from `DOCKER_CERT_PATH`, or `~/.docker` if unset, expecting `ca.pem`, `cert.pem` and `key.pem`)
- `ssh://user@server` — remote daemon over SSH (Linux/macOS; requires `ssh` locally and Docker CLI access remotely)
- `npipe:////./pipe/docker_engine` — Windows named pipe

Dockyard validates the connection before applying it. You can also enter just `host:port` for TCP or `user@server` for SSH.

### Docker Compose Support

Dockyard automatically detects containers created with Docker Compose and provides enhanced management features:

- **Project Grouping**: Containers from the same Docker Compose project are grouped together
- **Service Information**: Each container shows its service name from the docker-compose.yml file
- **Collapsible Groups**: Click on a project group to expand/collapse and view individual containers
- **Multi-select**: Entering selection mode expands Compose groups so all services can be selected
- **Status Overview**: Each group shows the number of running containers vs total containers

#### How it Works

Dockyard identifies Docker Compose containers by looking for the `com.docker.compose.project` label that Docker Compose automatically adds to containers. This allows for:

- Automatic project detection without manual configuration
- Support for multiple Docker Compose projects
- Proper service name display using the `com.docker.compose.service` label 



## Contributing

We welcome contributions from the community! To get started:

1. Fork the repository.
2. Create a new branch (`git checkout -b feature/YourFeature`).
3. Make your changes.
4. Commit your changes (`git commit -am 'Add YourFeature'`).
5. Push to the branch (`git push origin feature/YourFeature`).
6. Open a Pull Request.



## Development Setup

To set up a development environment:

1. Clone the repository: `git clone https://github.com/ropali/dockyard.git`
2. Navigate to the project directory: `cd dockyard`
3. Install Node.js dependencies: `yarn install`
4. Run the app in development mode: `yarn tauri dev`

## Releasing

Use the release script to bump the version, update `CHANGELOG.md`, verify the release build, commit, and create the release tag:

```bash
yarn release patch   # or: minor, major, 1.0.0-beta.1
```

Pass `--push` to also push the commit and tag and trigger the GitHub release workflow:

```bash
yarn release minor --push
```

Use `--skip-build` to skip the type check and release build, or `--help` for all options.

## Roadmap

- **Advanced Container Management**: Add features like container resource limits and custom network configurations.
- **Advanced Image Management**: Add more operations related to image management, such as registry push and pruning.
- **Compose Actions**: Add project-level start, stop and restart controls.


## License

Dockyard is licensed under the [MIT License](LICENSE).

## Acknowledgements

- Built with [Tauri](https://tauri.app/), [React.js](https://reactjs.org/), and [Rust](https://www.rust-lang.org/).
- Inspired by my personal itch of creating a beautiful Docker Client(especially for Linux).

## Community

Follow me on [Twitter/X](https://twitter.com/ropali_munshi) for updates and discussions.

## Support

If you encounter any issues, please report them on [GitHub Issues](https://github.com/ropali/dockyard/issues) page.

