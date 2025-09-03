import Header from '@/components/Header'
import Footer from '@/components/Footer'
import CloneGenerator from '@/components/CloneGenerator'

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-primary">
      <Header />
      <main>
        <CloneGenerator />
      </main>
      <Footer />
    </div>
  )
}