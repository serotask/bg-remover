export const metadata = { title: 'Serotask BG Remover: Next.js example', icons: { icon: '/logo.png' } };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
