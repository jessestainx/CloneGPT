/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ['localhost', 'vercel.app'],
  },
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Access-Control-Allow-Methods', value: 'GET, POST, PUT, DELETE, OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' },
        ],
      },
    ]
  },
  webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
    };
    
    // Ignore optional analytics packages during build
    if (!isServer) {
      const originalExternals = config.externals || [];
      config.externals = [
        ...originalExternals,
        function (context, request, callback) {
          const optionalPackages = [
            '@vercel/analytics',
            'posthog-js', 
            'mixpanel-browser',
            '@amplitude/analytics-browser'
          ];
          
          if (optionalPackages.includes(request)) {
            return callback(null, 'commonjs ' + request);
          }
          
          callback();
        }
      ];
    }
    
    return config;
  },
}

module.exports = nextConfig