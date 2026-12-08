import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
	base: "./",
	plugins: [
		VitePWA({
			registerType: "autoUpdate",
			includeAssets: ["pwa-192.png", "pwa-512.png", "pwa-icon.svg"],
			manifest: {
				name: "QR to Level",
				short_name: "QR Game",
				description: "Turn QR codes into deterministic, playable maze levels.",
				start_url: "./",
				scope: "./",
				display: "standalone",
				background_color: "#18181b",
				theme_color: "#18181b",
				icons: [
					{
						src: "pwa-192.png",
						sizes: "192x192",
						type: "image/png",
						purpose: "any",
					},
					{
						src: "pwa-512.png",
						sizes: "512x512",
						type: "image/png",
						purpose: "any maskable",
					},
					{
						src: "pwa-icon.svg",
						sizes: "any",
						type: "image/svg+xml",
						purpose: "any",
					},
				],
			},
			workbox: {
				globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest}"],
				navigateFallback: "index.html",
			},
		}),
	],
	devtools: {
		apply: "serve",
	},
	build: {
		chunkSizeWarningLimit: 1600,
	},
});
