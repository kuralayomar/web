/** @type {import('next').NextConfig} */
const nextConfig = {
    output: 'standalone',
    webpack: (config, { isServer }) => {
        if (isServer) {
            // Don't bundle onnxruntime-web on the server (it's browser-only)
            config.externals = [...(config.externals || []), "onnxruntime-web"];
        }

        config.resolve.alias = {
            ...(config.resolve.alias || {}),
            "onnxruntime-node": false,
        };

        return config;
    },
};

module.exports = nextConfig;
