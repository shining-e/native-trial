// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "ExactAlarm",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "ExactAlarm",
            targets: ["ExactAlarmPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "ExactAlarmPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/ExactAlarmPlugin")
    ]
)
