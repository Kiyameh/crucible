// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLinksValidator from 'starlight-links-validator';
import starlightSidebarTopics from 'starlight-sidebar-topics';

// https://astro.build/config
export default defineConfig({
	integrations: [
		starlight({
			title: 'Crucible',
			logo: {
				light: './src/assets/logo-light.svg',
				dark: './src/assets/logo-dark.svg',
				alt: 'Crucible',
				replacesTitle: true,
			},
			favicon: '/favicon.svg',
			social: [
				{ icon: 'github', label: 'GitHub', href: 'https://github.com/Kiyameh/crucible' },
			],
			defaultLocale: 'root',
			locales: {
				root: {
					label: 'English',
					lang: 'en',
				},
			},
			customCss: [
				'@fontsource/outfit/latin-400.css',
				'@fontsource/outfit/latin-500.css',
				'@fontsource/outfit/latin-600.css',
				'@fontsource/outfit/latin-700.css',
				'@fontsource/geist-mono/latin-400.css',
				'@fontsource/geist-mono/latin-500.css',
				'./src/styles/chrome.css',
			],
			components: {
				Head: './src/overrides/Head.astro',
				Hero: './src/overrides/Hero.astro',
				PageTitle: './src/overrides/PageTitle.astro',
				Sidebar: './src/overrides/Sidebar.astro',
				SiteTitle: './src/overrides/SiteTitle.astro',
			},
			plugins: [
				starlightLinksValidator(),
				starlightSidebarTopics(
					[
						{
							label: 'CLI',
							link: '/cli/',
							items: [
								'cli/get-started',
								'cli/install',
								'cli/update',
								'cli/remove',
								'cli/propose',
								'cli/lockfile',
								'cli/agent-targets',
								'cli/troubleshooting',
								'cli/reference',
							],
						},
						{
							label: 'Harness',
							link: '/harness/',
							items: [
								'harness/get-started',
								'harness/phases',
								'harness/skills',
								'harness/rules',
								'harness/stores',
								'harness/stacks',
								'harness/contribute',
							],
						},
						{
							label: 'White Room',
							link: '/white-room/',
							items: [
								'white-room/get-started',
								'white-room/install',
								'white-room/serve',
								'white-room/sources',
								'white-room/panels',
								'white-room/config',
								'white-room/memory',
								'white-room/troubleshooting',
							],
						},
					],
					{
						exclude: ['/', '/404'],
					},
				),
			],
		}),
	],
});
