/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                background: '#0a0a0a',
                surface: '#121212',
                accent: '#135bec',
                'accent-hover': '#0e46b8',
            },
            fontFamily: {
                sans: ['Space Grotesk', 'Inter', 'sans-serif'],
            }
        },
    },
    plugins: [],
}
