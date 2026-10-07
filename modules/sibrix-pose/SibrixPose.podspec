require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "SibrixPose"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = "https://github.com/Cibucico/sibrix-fit"
  s.license      = "UNLICENSED"
  s.authors      = "Sibrix Group"
  s.platforms    = { :ios => min_ios_version_supported }
  s.source       = { :git => "https://github.com/Cibucico/sibrix-fit.git", :tag => "#{s.version}" }

  s.source_files = ["ios/**/*.{swift}", "ios/**/*.{m,mm}"]
  # The MediaPipe model is downloaded into this folder by app.plugin.js at prebuild.
  s.resources = ["ios/Models/*.task"]

  load "nitrogen/generated/ios/SibrixPose+autolinking.rb"
  add_nitrogen_files(s)

  s.dependency "React-jsi"
  s.dependency "React-callinvoker"
  s.dependency "VisionCamera"
  # Pinned to the 0.10 API this module is written against; 1.x is a reviewed upgrade.
  s.dependency "MediaPipeTasksVision", "~> 0.10"
  install_modules_dependencies(s)
end
