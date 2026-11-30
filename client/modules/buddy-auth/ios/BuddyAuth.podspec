Pod::Spec.new do |s|
  s.name = 'BuddyAuth'
  s.version = '1.0.0'
  s.summary = 'Fundleaf loopback OAuth callback'
  s.description = s.summary
  s.homepage = 'https://github.com/Jatti045/fintech-platform'
  s.author = 'Fundleaf'
  s.platforms = { :ios => '15.1' }
  s.source = { :git => 'https://github.com/Jatti045/fintech-platform.git' }
  s.source_files = '*.swift'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
end
