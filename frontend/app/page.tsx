import { Nav } from "@/components/landing/nav";
import { Hero } from "@/components/landing/hero";
import { Problem } from "@/components/landing/problem";
import { Modules } from "@/components/landing/modules";
import { FeedPreview } from "@/components/landing/feed-preview";
import { Tech } from "@/components/landing/tech";
import { Pricing } from "@/components/landing/pricing";
import { FinalCta } from "@/components/landing/final-cta";
import { Footer } from "@/components/landing/footer";
import { DemoModalProvider } from "@/components/landing/demo-modal-context";
import { DemoModal } from "@/components/landing/demo-modal";

export default function Page() {
  return (
    <DemoModalProvider>
      <Nav />
      <main className="bg-bg">
        <Hero />
        <Problem />
        <Modules />
        <FeedPreview />
        <Tech />
        <Pricing />
        <FinalCta />
      </main>
      <Footer />
      <DemoModal />
    </DemoModalProvider>
  );
}
