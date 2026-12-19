import { Outlet } from "react-router-dom";
import "@/newsite/newsite.css";
import { LangProvider } from "@/newsite/lang";
import { Footer, Header, type Actions } from "@/newsite/Chrome";
import { useClassRegistration } from "@/newsite/useClassRegistration";

/* The main site's other pages (about, contact, policies, checkout, payment
   results) under the new design's header. The header sits in a `.ns`
   wrapper with display:contents, so the page content keeps its own
   Tailwind styles and the nav stays sticky down the whole page. */
const LayoutInner = () => {
  const reg = useClassRegistration({ handleRegisterLink: false });
  const act: Actions = {
    online: reg.openOnline,
    offline: reg.openOffline,
    video: () => {},
    bridal: () => {},
  };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="ns ns-chrome" data-lang="en">
        <Header page="site" act={act} />
      </div>
      <main className="flex-grow">
        <Outlet />
      </main>
      <div className="ns" data-lang="en">
        <Footer page="site" />
      </div>
      {reg.dialogs}
    </div>
  );
};

const Layout = () => (
  <LangProvider englishOnly>
    <LayoutInner />
  </LangProvider>
);

export default Layout;
