import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { useAuth } from "@/context/AuthContext";
import { WHATSAPP_NUMBERS } from "@/lib/contact";
import { checkRegistration, getMyOnlineRegistration } from "@/lib/registration";
import { getPaymentSummary } from "@/lib/payment";
import {
  IS_OFFLINE_REGISTRATION_OPEN,
  IS_ONLINE_REGISTRATION_OPEN,
  MASTERCLASS_DETAILS,
  OFFLINE_MASTERCLASS_DETAILS,
} from "@/lib/masterclass";
import OnlineRegistrationDialog from "@/components/classes/OnlineRegistrationDialog";
import RegistrationDialog from "@/components/classes/RegistrationDialog";
import RegistrationClosedDialog from "@/components/classes/RegistrationClosedDialog";
import type { AuthUser } from "@/types/auth";

/*
 * The new pages' "Register" buttons use the main site's own registration:
 * the same forms, checks and checkout as the Online / Offline class pages
 * (components/classes/OnlineClasses.tsx and OfflineClasses.tsx).
 */
/* handleRegisterLink: open the online form for a ?register=1 link. Only the
   online / home pages do; the shared layout (about, checkout, …) must leave
   the link alone so it reaches the online page. */
export const useClassRegistration = ({ handleRegisterLink = true }: { handleRegisterLink?: boolean } = {}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, handleAuthenticated, requireAuth } = useAuth();

  const [onlineFormOpen, setOnlineFormOpen] = useState(false);
  const [onlineClosedOpen, setOnlineClosedOpen] = useState(false);
  const [offlineFormOpen, setOfflineFormOpen] = useState(false);
  const [offlineClosedOpen, setOfflineClosedOpen] = useState(false);
  const checking = useRef(false);

  const checkout = (variant: "online" | "offline") => {
    const d = variant === "online" ? MASTERCLASS_DETAILS : OFFLINE_MASTERCLASS_DETAILS;
    const params = new URLSearchParams({
      variant,
      course: d.courseName,
      amount: String(d.fee),
      feeLabel: d.feeLabel,
      summaryLabel: d.summaryLabel,
      trustLine: d.trustLine,
    });
    navigate(`/classes/checkout?${params.toString()}`);
  };

  /* Online: no OTP. Paid already → checkout's "enrolled" view; form filled
     already → straight to payment; otherwise the registration form. */
  const openOnline = async () => {
    if (checking.current) return;

    if (!user) {
      if (!IS_ONLINE_REGISTRATION_OPEN) setOnlineClosedOpen(true);
      else setOnlineFormOpen(true);
      return;
    }

    checking.current = true;
    try {
      const summary = await getPaymentSummary(MASTERCLASS_DETAILS.courseName, "online").catch(() => null);
      if (summary?.advance.status === "PAID") {
        checkout("online");
        return;
      }
      if (!IS_ONLINE_REGISTRATION_OPEN) {
        setOnlineClosedOpen(true);
        return;
      }
      if (await getMyOnlineRegistration()) {
        checkout("online");
        return;
      }
      setOnlineFormOpen(true);
    } finally {
      checking.current = false;
    }
  };

  /* Offline: closed until the next batch's dates are out; then login +
     registration form → checkout, exactly like the Offline class page. */
  const openOffline = () => {
    if (!IS_OFFLINE_REGISTRATION_OPEN) {
      setOfflineClosedOpen(true);
      return;
    }
    requireAuth(async () => {
      const registered = await checkRegistration(OFFLINE_MASTERCLASS_DETAILS.courseName, "offline");
      if (!registered) {
        setOfflineFormOpen(true);
        return;
      }
      const summary = await getPaymentSummary(OFFLINE_MASTERCLASS_DETAILS.courseName, "offline").catch(() => null);
      if (summary?.advance.status === "PAID") {
        navigate(
          `/classes/checkout?${new URLSearchParams({
            variant: "offline",
            course: OFFLINE_MASTERCLASS_DETAILS.courseName,
            installment: "second",
            showAdvanceConfirmation: "1",
          }).toString()}`,
        );
        return;
      }
      checkout("offline");
    });
  };

  // The checkout page sends people back with ?register=1 when they arrive
  // there without having filled in the online form on this device.
  useEffect(() => {
    if (!handleRegisterLink || searchParams.get("register") !== "1") return;
    const next = new URLSearchParams(searchParams);
    next.delete("register");
    setSearchParams(next, { replace: true });
    if (IS_ONLINE_REGISTRATION_OPEN) setOnlineFormOpen(true);
    else setOnlineClosedOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const dialogs = (
    <>
      <OnlineRegistrationDialog
        open={onlineFormOpen}
        onOpenChange={setOnlineFormOpen}
        onSuccess={(registered: AuthUser) => {
          handleAuthenticated(registered);
          setOnlineFormOpen(false);
          checkout("online");
        }}
      />
      <RegistrationClosedDialog
        open={onlineClosedOpen}
        onOpenChange={setOnlineClosedOpen}
        courseLabel="Online Masterclass"
        whatsappNumber={WHATSAPP_NUMBERS.onlineClass}
        courseName={MASTERCLASS_DETAILS.courseName}
        variant="online"
        startOn="closed"
      />
      <RegistrationDialog
        open={offlineFormOpen}
        onOpenChange={setOfflineFormOpen}
        courseName={OFFLINE_MASTERCLASS_DETAILS.courseName}
        variant="offline"
        amount={OFFLINE_MASTERCLASS_DETAILS.fee}
        onSuccess={() => {
          setOfflineFormOpen(false);
          checkout("offline");
        }}
      />
      <RegistrationClosedDialog
        open={offlineClosedOpen}
        onOpenChange={setOfflineClosedOpen}
        courseName={OFFLINE_MASTERCLASS_DETAILS.courseName}
        variant="offline"
        startOn="closed"
      />
    </>
  );

  return { openOnline: () => void openOnline(), openOffline, dialogs };
};
