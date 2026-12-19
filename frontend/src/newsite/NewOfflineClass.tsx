import { useState } from "react";
import "./newsite.css";
import { LangProvider, useLang } from "./lang";
import { BridalModal, Footer, Header, VideoModal, type Actions } from "./Chrome";
import { useClassRegistration } from "./useClassRegistration";
import OfflineClasses from "@/components/classes/OfflineClasses";

/* Offline class page: the full offline class content (its own enrol and
   payment flow) between the new design's header and footer.
   The offline content is styled with the main site's Tailwind classes, so it
   sits outside the `.ns` wrappers, whose resets would break it. The header
   wrapper uses display:contents so the nav stays sticky down the whole page. */
const NewOfflineClassInner = () => {
  const { lang } = useLang();
  const reg = useClassRegistration({ handleRegisterLink: false });
  const [video, setVideo] = useState(false);
  const [bridal, setBridal] = useState(false);
  const act: Actions = {
    online: reg.openOnline,
    offline: reg.openOffline,
    video: () => setVideo(true),
    bridal: () => setBridal(true),
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="ns ns-chrome" data-lang={lang}>
        <Header page="offline" act={act} />
      </div>
      <main id="top" className="overflow-x-clip bg-background">
        <section className="container mx-auto px-4 pt-10 md:pt-16 pb-20">
          <OfflineClasses />
        </section>
      </main>
      <div className="ns" data-lang={lang}>
        <Footer page="offline" />
        <VideoModal open={video} onClose={() => setVideo(false)} />
        <BridalModal open={bridal} onClose={() => setBridal(false)} />
        {reg.dialogs}
      </div>
    </div>
  );
};

const NewOfflineClass = () => (
  <LangProvider englishOnly>
    <NewOfflineClassInner />
  </LangProvider>
);

export default NewOfflineClass;
