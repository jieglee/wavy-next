import { Bagel_Fat_One, Pixelify_Sans, Poppins } from 'next/font/google'

/** Font pixel/retro untuk judul halaman Verifikasi Halaman Event */
export const pixelifySans = Pixelify_Sans({
  subsets: ['latin'],
  weight: ['600', '700'],
  display: 'swap',
  variable: '--font-pixelify',
})

export const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-poppins',
})

export const bagelFatOne = Bagel_Fat_One({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-bagel-fat-one',
})
