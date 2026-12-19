import { Navigate, useSearchParams } from "react-router-dom";

/* The online and offline classes each have their own page now. Old links
   (/classes, ?type=online|offline, the checkout's "back", ?register=1) land
   there with their other parameters kept. */
const Classes = () => {
  const [searchParams] = useSearchParams();
  const target = searchParams.get("type") === "online" ? "/online-class" : "/offline-class";
  const rest = new URLSearchParams(searchParams);
  rest.delete("type");
  const query = rest.toString();
  return <Navigate to={`${target}${query ? `?${query}` : ""}`} replace />;
};

export default Classes;
