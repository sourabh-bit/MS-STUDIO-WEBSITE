import { Navigate, useSearchParams } from "react-router-dom";
import { MapPin, Video } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import OfflineClasses from "@/components/classes/OfflineClasses";
import OnlineClasses from "@/components/classes/OnlineClasses";
// import ClassesHeader from "@/components/classes/ClassesHeader";

const Classes = () => {
  // The tab lives in the URL (?type=online) so going back from checkout,
  // payment or login returns to the class the visitor was looking at.
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("type") === "online" ? "online" : "offline";

  // The online class has its own page now; old links (and the checkout's
  // "back" / ?register=1) land there with their other parameters kept.
  if (activeTab === "online") {
    const rest = new URLSearchParams(searchParams);
    rest.delete("type");
    const query = rest.toString();
    return <Navigate to={`/online-class${query ? `?${query}` : ""}`} replace />;
  }

  const setActiveTab = (tab: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("type", tab);
    setSearchParams(next, { replace: true });
  };

  return (
    <main className="min-h-screen overflow-x-clip bg-background">

      <section className="container mx-auto px-4 pt-6 md:pt-20 pb-20">

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full flex justify-center flex-col">
          <TabsList className="w-full max-w-md mx-auto mb-2 md:mb-2 bg-secondary/50 p-1 h-auto">
            <TabsTrigger
              value="offline"
              className="min-w-0 flex-1 py-3 px-3 sm:px-6 font-serif text-base sm:text-lg gap-2 data-[state=inactive]:font-normal data-[state=inactive]:text-foreground/45 data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-primary-foreground data-[state=active]:shadow-soft transition-all duration-300"
            >
              <MapPin className="h-4 w-4" />
              Offline Classes
            </TabsTrigger>
            <TabsTrigger
              value="online"
              className="min-w-0 flex-1 py-3 px-3 sm:px-6 font-serif text-base sm:text-lg gap-2 data-[state=inactive]:font-normal data-[state=inactive]:text-foreground/45 data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-primary-foreground data-[state=active]:shadow-soft transition-all duration-300"
            >
              <Video className="h-4 w-4" />
              Online Classes
            </TabsTrigger>
          </TabsList>

          <p className="mb-4 text-center font-sans text-[11px] tracking-[0.12em] text-dusty-rose uppercase sm:text-xs sm:tracking-[0.2em] md:mb-16">
            {activeTab === "offline"
              ? "In-person - 7 day intensive in New Delhi"
              : "Live online - from anywhere in the world"}
          </p>

          <TabsContent value="online" className="animate-fade-in">
            <OnlineClasses />
          </TabsContent>

          <TabsContent value="offline" className="animate-fade-in">
            <OfflineClasses />
          </TabsContent>
        </Tabs>
      </section>
    </main>
  );
};

export default Classes;


