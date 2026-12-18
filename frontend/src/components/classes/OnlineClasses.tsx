import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { useAuth } from "@/context/AuthContext";
import { WHATSAPP_NUMBERS } from "@/lib/contact";
import { getMyOnlineRegistration } from "@/lib/registration";
import { getPaymentSummary } from "@/lib/payment";
import { IS_ONLINE_REGISTRATION_OPEN, MASTERCLASS_DETAILS } from "@/lib/masterclass";

import OnlineHeroBanner from "./sections/Online classes/OnlineHeroBanner";
import CourseOverview from "./sections/Online classes/CourseOverview";
import BonusTakeaways from "./sections/Online classes/BonusTakeaways";
import MasterclassFlow from "./sections/Online classes/MasterclassFlow";
import OnlineGallery from "./sections/Online classes/OnlineGallery";
import WhoShouldAttend from "./sections/Online classes/WhoShouldAttend";
import OnlinePaymentSection from "./sections/Online classes/OnlinePaymentSection";
import StickyPaymentBar from "./sections/Online classes/StickyPaymentBar";
import OnlineRegistrationDialog from "./OnlineRegistrationDialog";
import RegistrationClosedDialog from "./RegistrationClosedDialog";
import type { AuthUser } from "@/types/auth";

const OnlineClasses = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, handleAuthenticated } = useAuth();
  const [isRegistrationOpen, setIsRegistrationOpen] = useState(false);
  const [isRegistrationClosedOpen, setIsRegistrationClosedOpen] = useState(false);
  const [closedDialogStart, setClosedDialogStart] = useState<"closed" | "interest">("closed");
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  // Guards against a double tap firing two checks (and two dialogs) before
  // the first one has even set isChecking.
  const checkInFlightRef = useRef(false);

  // A returning student who has already paid sees "You're Enrolled" right
  // away instead of a pay button. Backend state only — nothing cached.
  useEffect(() => {
    if (!user) {
      setIsEnrolled(false);
      return;
    }

    let cancelled = false;

    getPaymentSummary(MASTERCLASS_DETAILS.courseName, "online")
      .then((summary) => {
        if (!cancelled) {
          setIsEnrolled(summary.advance.status === "PAID");
        }
      })
      .catch(() => {
        // Non-critical — the click-time check below is the real gate.
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const showRegistrationClosed = () => {
    setClosedDialogStart("closed");
    setIsRegistrationClosedOpen(true);
  };

  // The pricing section's "Register Your Interest" goes straight to the form.
  const showInterestForm = () => {
    setClosedDialogStart("interest");
    setIsRegistrationClosedOpen(true);
  };

  const goToCheckout = () => {
    const params = new URLSearchParams({
      variant: "online",
      course: MASTERCLASS_DETAILS.courseName,
      amount: String(MASTERCLASS_DETAILS.fee),
      feeLabel: MASTERCLASS_DETAILS.feeLabel,
      summaryLabel: MASTERCLASS_DETAILS.summaryLabel,
      trustLine: MASTERCLASS_DETAILS.trustLine,
    });

    navigate(`/classes/checkout?${params.toString()}`);
  };

  // No OTP login for the online masterclass: every enrol button opens the
  // registration form, and submitting it signs the student in under their
  // WhatsApp number and goes on to the review page → ICICI payment.
  // Someone who has already paid goes straight to the checkout page's
  // "You're enrolled" view instead of being able to pay a second time.
  const openCheckout = async () => {
    if (checkInFlightRef.current) {
      return;
    }

    if (isEnrolled) {
      goToCheckout();
      return;
    }

    if (!user) {
      if (!IS_ONLINE_REGISTRATION_OPEN) {
        showRegistrationClosed();
        return;
      }

      setIsRegistrationOpen(true);
      return;
    }

    // Signed in: check once more whether they've paid since the page loaded.
    checkInFlightRef.current = true;
    setIsChecking(true);

    try {
      const summary = await getPaymentSummary(MASTERCLASS_DETAILS.courseName, "online").catch(() => null);

      if (summary?.advance.status === "PAID") {
        setIsEnrolled(true);
        goToCheckout();
        return;
      }

      if (!IS_ONLINE_REGISTRATION_OPEN) {
        showRegistrationClosed();
        return;
      }

      // Already filled the form in (on this device, any time before) —
      // straight to payment. Their details can be changed from there.
      if (await getMyOnlineRegistration()) {
        goToCheckout();
        return;
      }

      setIsRegistrationOpen(true);
    } finally {
      checkInFlightRef.current = false;
      setIsChecking(false);
    }
  };

  // The checkout page sends someone back here with ?register=1 when they
  // arrive there without having filled in the form on this device.
  useEffect(() => {
    if (searchParams.get("register") !== "1") {
      return;
    }

    const next = new URLSearchParams(searchParams);
    next.delete("register");
    setSearchParams(next, { replace: true });

    if (IS_ONLINE_REGISTRATION_OPEN) {
      setIsRegistrationOpen(true);
    } else {
      showRegistrationClosed();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Runs after the registration form is saved (the browser is now signed
  // in). This only takes the student to the review page — the actual ICICI
  // payment only starts when they click Pay Now there.
  const handleRegistrationSuccess = (registeredUser: AuthUser) => {
    handleAuthenticated(registeredUser);
    setIsRegistrationOpen(false);
    goToCheckout();
  };

  const ctaProps = { onOpenCheckout: () => void openCheckout(), isEnrolled, isBusy: isChecking };

  return (
    <>
      {/* -mx-4 cancels the page container's padding on phones, so each
          section's own padding is the only gutter and backgrounds run
          edge to edge. */}
      <div className="-mx-4 space-y-0 pb-6 sm:mx-0 md:pb-12 lg:pb-0">
        <OnlineHeroBanner {...ctaProps} />
        <CourseOverview />
        <BonusTakeaways />
        <MasterclassFlow />
        <OnlineGallery />
        <WhoShouldAttend />
        <OnlinePaymentSection {...ctaProps} onRegisterInterest={showInterestForm} />
      </div>
      <StickyPaymentBar {...ctaProps} />

      <OnlineRegistrationDialog
        open={isRegistrationOpen}
        onOpenChange={setIsRegistrationOpen}
        onSuccess={handleRegistrationSuccess}
      />

      <RegistrationClosedDialog
        open={isRegistrationClosedOpen}
        onOpenChange={setIsRegistrationClosedOpen}
        courseLabel="Online Masterclass"
        whatsappNumber={WHATSAPP_NUMBERS.onlineClass}
        courseName={MASTERCLASS_DETAILS.courseName}
        variant="online"
        startOn={closedDialogStart}
      />
    </>
  );
};

export default OnlineClasses;
