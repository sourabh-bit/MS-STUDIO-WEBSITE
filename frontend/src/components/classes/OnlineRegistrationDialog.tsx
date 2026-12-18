import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import {
  getCountryCallingCode,
  isValidPhoneNumber,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js";

import CountryCodeSelect from "@/components/auth/CountryCodeSelect";
import WhatsAppIcon from "@/components/icons/WhatsAppIcon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { COUNTRY_GROUPS, DEFAULT_COUNTRY, INDIA, findCountry } from "@/lib/countries";
import { INDIAN_STATES } from "@/lib/indian-states";
import { MASTERCLASS_DETAILS, formatInrSymbol } from "@/lib/masterclass";
import { getMyOnlineRegistration, submitOnlineRegistration, verifyEmailAddress } from "@/lib/registration";
import type { AuthUser } from "@/types/auth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

type EmailStatus =
  | { state: "idle" }
  | { state: "checking"; email: string }
  | { state: "valid"; email: string }
  | { state: "invalid"; email: string; message: string };

const RequiredMark = () => <span className="text-dusty-rose">*</span>;

type OnlineRegistrationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Called once the registration is saved and the browser is signed in.
  onSuccess: (user: AuthUser) => void;
};

// The online masterclass sign-up: no OTP. Name, WhatsApp number and email
// are required (the button stays off until all three are filled in);
// everything else is optional, and a GST invoice needs its own three
// details once the toggle is on.
const OnlineRegistrationDialog = ({ open, onOpenChange, onSuccess }: OnlineRegistrationDialogProps) => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [whatsappCountry, setWhatsappCountry] = useState<CountryCode>(DEFAULT_COUNTRY);
  const [whatsappLocal, setWhatsappLocal] = useState("");
  const [email, setEmail] = useState("");
  const [emailStatus, setEmailStatus] = useState<EmailStatus>({ state: "idle" });
  const [country, setCountry] = useState(INDIA);
  // Country follows the WhatsApp number's country code until they pick one.
  const [hasPickedCountry, setHasPickedCountry] = useState(false);
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [wantsGstInvoice, setWantsGstInvoice] = useState(false);
  const [billerName, setBillerName] = useState("");
  const [gstin, setGstin] = useState("");
  const [address, setAddress] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const latestEmailRef = useRef("");

  useEffect(() => {
    if (!open) {
      return;
    }

    // Someone already signed in (e.g. coming back to finish paying) starts
    // with their details filled in.
    const parsed = user?.phone ? parsePhoneNumberFromString(user.phone) : undefined;
    const startCountry = (parsed?.country as CountryCode | undefined) ?? DEFAULT_COUNTRY;

    setName(user?.name ?? "");
    setWhatsappCountry(startCountry);
    setWhatsappLocal(parsed?.nationalNumber ?? "");
    setEmail(user?.email ?? "");
    setEmailStatus({ state: "idle" });
    setCountry(findCountry(startCountry)?.name ?? INDIA);
    setHasPickedCountry(false);
    setState("");
    setCity("");
    setInstagramHandle("");
    setWantsGstInvoice(false);
    setBillerName("");
    setGstin("");
    setAddress("");
    setShowErrors(false);
    setIsSubmitting(false);

    if (!user) {
      return;
    }

    // Coming back to change their details: start from everything saved,
    // so pressing Submit never wipes their GST or address details.
    let cancelled = false;

    getMyOnlineRegistration().then((saved) => {
      if (cancelled || !saved) {
        return;
      }

      const savedPhone = parsePhoneNumberFromString(saved.whatsappNumber);

      setName(saved.name);
      if (savedPhone?.country) {
        setWhatsappCountry(savedPhone.country as CountryCode);
        setWhatsappLocal(savedPhone.nationalNumber);
      }
      setEmail(saved.email);
      if (saved.country) {
        setCountry(saved.country);
        setHasPickedCountry(true);
      }
      setState(saved.state);
      setCity(saved.city);
      setInstagramHandle(saved.instagramHandle);
      setWantsGstInvoice(saved.wantsGstInvoice);
      setBillerName(saved.billerName);
      setGstin(saved.gstin);
      setAddress(saved.address);
    });

    return () => {
      cancelled = true;
    };
  }, [open, user]);

  const trimmedName = name.trim();
  const trimmedEmail = email.trim().toLowerCase();
  const isNameValid = trimmedName.length >= 2;
  const isWhatsappValid = whatsappLocal.trim() !== "" && isValidPhoneNumber(whatsappLocal, whatsappCountry);
  const isEmailShapeValid = EMAIL_PATTERN.test(trimmedEmail);
  const isEmailRejected = emailStatus.state === "invalid" && emailStatus.email === trimmedEmail;
  const isIndia = country === INDIA;

  // The three required fields — the button only turns on once all are in.
  const canSubmit = isNameValid && isWhatsappValid && isEmailShapeValid && !isEmailRejected && !isSubmitting;

  const handleWhatsappCountryChange = (value: CountryCode) => {
    setWhatsappCountry(value);

    if (!hasPickedCountry) {
      const next = findCountry(value)?.name ?? INDIA;
      if (next !== country) {
        setCountry(next);
        setState("");
      }
    }
  };

  const handleCountryChange = (value: string) => {
    setHasPickedCountry(true);
    setCountry(value);
    setState("");
  };

  const checkEmail = async () => {
    if (!isEmailShapeValid) {
      return;
    }

    if (emailStatus.state !== "idle" && "email" in emailStatus && emailStatus.email === trimmedEmail) {
      return;
    }

    latestEmailRef.current = trimmedEmail;
    setEmailStatus({ state: "checking", email: trimmedEmail });

    const result = await verifyEmailAddress(trimmedEmail);

    // A newer address was typed while this one was being checked.
    if (latestEmailRef.current !== trimmedEmail) {
      return;
    }

    setEmailStatus(
      "message" in result
        ? { state: "invalid", email: trimmedEmail, message: result.message }
        : { state: "valid", email: trimmedEmail },
    );
  };

  const gstErrors = {
    billerName: wantsGstInvoice && !billerName.trim() ? "Enter the name for the invoice" : "",
    gstin: wantsGstInvoice && !GSTIN_PATTERN.test(gstin.trim().toUpperCase()) ? "Enter a valid 15-character GSTIN" : "",
    address: wantsGstInvoice && !address.trim() ? "Enter the billing address" : "",
  };
  const hasGstErrors = Boolean(gstErrors.billerName || gstErrors.gstin || gstErrors.address);

  const handleSubmit = async () => {
    if (!canSubmit) {
      return;
    }

    if (hasGstErrors) {
      setShowErrors(true);
      toast({ title: "Complete your GST invoice details", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await submitOnlineRegistration({
        name: trimmedName,
        whatsappNumber: `+${getCountryCallingCode(whatsappCountry)}${whatsappLocal.replace(/\D/g, "")}`,
        email: trimmedEmail,
        country,
        state: state.trim() || undefined,
        city: city.trim() || undefined,
        instagramHandle: instagramHandle.trim() || undefined,
        wantsGstInvoice,
        billerName: wantsGstInvoice ? billerName.trim() : undefined,
        gstin: wantsGstInvoice ? gstin.trim().toUpperCase() : undefined,
        address: wantsGstInvoice ? address.trim() : undefined,
        courseName: MASTERCLASS_DETAILS.courseName,
      });

      onSuccess(result.user);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again.";

      // The server's email check is the final word — show it on the field.
      if (/email/i.test(message)) {
        setEmailStatus({ state: "invalid", email: trimmedEmail, message });
      }

      toast({ title: "Couldn't save your details", description: message, variant: "destructive" });
      setIsSubmitting(false);
    }
  };

  const fieldError = (message: string) =>
    showErrors && message ? <p className="text-[11px] text-destructive">{message}</p> : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader className="space-y-1">
          <p className="font-sans text-[10px] tracking-[0.3em] text-dusty-rose uppercase">
            Online Masterclass · {MASTERCLASS_DETAILS.dateLabel}
          </p>
          <DialogTitle className="font-serif text-xl">Register</DialogTitle>
          <DialogDescription className="sr-only">Online masterclass registration</DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-dusty-rose/25 bg-primary/[0.04] px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate font-serif text-sm text-foreground">Online Masterclass</p>
            <p className="font-sans text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
              {MASTERCLASS_DETAILS.timeLabel}
            </p>
          </div>
          <p className="shrink-0 font-serif text-base text-foreground">{formatInrSymbol(MASTERCLASS_DETAILS.fee)}</p>
        </div>

        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
          noValidate
        >
          <div className="space-y-1">
            <Label htmlFor="online-name" className="text-xs">
              Full name <RequiredMark />
            </Label>
            <Input
              id="online-name"
              className="h-10"
              placeholder="Your full name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="online-whatsapp" className="text-xs">
              WhatsApp number <RequiredMark />
            </Label>
            <div className="flex gap-2">
              <CountryCodeSelect value={whatsappCountry} onChange={handleWhatsappCountryChange} />
              <Input
                id="online-whatsapp"
                className="h-10 flex-1"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="98765 43210"
                value={whatsappLocal}
                onChange={(event) => setWhatsappLocal(event.target.value)}
              />
            </div>
            <p className="flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
              <WhatsAppIcon className="mt-px h-3.5 w-3.5 shrink-0 text-[#25D366]" />
              <span>Class link &amp; updates are sent on WhatsApp.</span>
            </p>
            {whatsappLocal.trim() !== "" && !isWhatsappValid && (
              <p className="text-[11px] text-destructive">
                This doesn't look like a valid number for +{getCountryCallingCode(whatsappCountry)}.
              </p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="online-email" className="text-xs">
              Email address <RequiredMark />
            </Label>
            <div className="relative">
              <Input
                id="online-email"
                className="h-10 pr-9"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@email.com"
                value={email}
                aria-invalid={isEmailRejected}
                onChange={(event) => {
                  setEmail(event.target.value);
                  latestEmailRef.current = "";
                  setEmailStatus({ state: "idle" });
                }}
                onBlur={() => void checkEmail()}
              />
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                {emailStatus.state === "checking" && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                {emailStatus.state === "valid" && emailStatus.email === trimmedEmail && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                )}
              </span>
            </div>
            {isEmailRejected ? (
              <p className="text-[11px] text-destructive">{emailStatus.message}</p>
            ) : email.trim() !== "" && !isEmailShapeValid ? (
              <p className="text-[11px] text-destructive">Enter a valid email address, like name@gmail.com.</p>
            ) : null}
          </div>

          <div className="flex items-center gap-3 pt-1">
            <span className="h-px flex-1 bg-border" />
            <span className="font-sans text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
              Optional
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="space-y-1">
            <Label htmlFor="online-country" className="text-xs">
              Country
            </Label>
            <Select value={country} onValueChange={handleCountryChange}>
              <SelectTrigger id="online-country" className="h-10">
                <SelectValue placeholder="Select country" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {COUNTRY_GROUPS.map((group, index) => (
                  <SelectGroup key={group.label}>
                    {index > 0 && <SelectSeparator />}
                    <SelectLabel className="text-[10px] tracking-[0.15em] text-muted-foreground uppercase">
                      {group.label}
                    </SelectLabel>
                    {group.countries.map((option) => (
                      <SelectItem key={option.iso2} value={option.name}>
                        <span className="mr-2">{option.flag}</span>
                        {option.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="online-state" className="text-xs">
                {isIndia ? "State" : "State / Region"}
              </Label>
              {isIndia ? (
                <Select value={state} onValueChange={setState}>
                  <SelectTrigger id="online-state" className="h-10">
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {INDIAN_STATES.map((option) => (
                      <SelectItem key={option.code} value={option.name}>
                        {option.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id="online-state"
                  className="h-10"
                  placeholder="e.g. California"
                  value={state}
                  onChange={(event) => setState(event.target.value)}
                />
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="online-city" className="text-xs">
                City
              </Label>
              <Input
                id="online-city"
                className="h-10"
                placeholder="Your city"
                autoComplete="address-level2"
                value={city}
                onChange={(event) => setCity(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="online-instagram" className="text-xs">
              Instagram handle
            </Label>
            <Input
              id="online-instagram"
              className="h-10"
              placeholder="@yourhandle"
              value={instagramHandle}
              onChange={(event) => setInstagramHandle(event.target.value)}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2.5">
            <div>
              <Label htmlFor="online-gst-toggle" className="text-xs">
                GST invoice
              </Label>
            </div>
            <Switch id="online-gst-toggle" checked={wantsGstInvoice} onCheckedChange={setWantsGstInvoice} />
          </div>

          {wantsGstInvoice && (
            <div className="space-y-2.5 rounded-lg border border-border/60 p-3">
              <div className="space-y-1">
                <Label htmlFor="online-biller-name" className="text-xs">
                  Name on invoice <RequiredMark />
                </Label>
                <Input
                  id="online-biller-name"
                  className="h-10"
                  placeholder="Your name or company name"
                  value={billerName}
                  onChange={(event) => setBillerName(event.target.value)}
                />
                {fieldError(gstErrors.billerName)}
              </div>

              <div className="space-y-1">
                <Label htmlFor="online-gstin" className="text-xs">
                  GSTIN number <RequiredMark />
                </Label>
                <Input
                  id="online-gstin"
                  className="h-10 uppercase"
                  placeholder="07ABCDE1234F1Z5"
                  maxLength={15}
                  value={gstin}
                  onChange={(event) => setGstin(event.target.value.toUpperCase().replace(/\s/g, ""))}
                />
                {fieldError(gstErrors.gstin)}
              </div>

              <div className="space-y-1">
                <Label htmlFor="online-address" className="text-xs">
                  Billing address <RequiredMark />
                </Label>
                <Textarea
                  id="online-address"
                  className="min-h-[64px] text-sm"
                  placeholder="Address as registered for GST"
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                />
                {fieldError(gstErrors.address)}
              </div>
            </div>
          )}

          <Button type="submit" className="h-11 w-full" disabled={!canSubmit}>
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSubmitting ? "Saving…" : "Submit"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default OnlineRegistrationDialog;
