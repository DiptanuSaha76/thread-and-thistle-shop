import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link, useNavigate } from "@tanstack/react-router";
import { Check, Wallet, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Summary, Benefits } from "./shared";
import { useStore } from "@/lib/store/state";
import { CheckoutError } from "@/lib/store/orders";
import { checkShippingServiceability } from "@/lib/shipping/functions";
import { totals, money, type Address, type Order } from "@/lib/store/catalogue";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, useCompleteProfileGate } from "@/lib/auth";

type PaymentId = "cod";
const newKey = () => crypto.randomUUID();
/** Indian mobile as 10 digits (accepts +91 / 91 prefixes and spaces). */
const tenDigits = (phone: string) => phone.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
const emptyAddress: Address = {
  fullName: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
};
const states = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];
export function CheckoutPage() {
  const store = useStore();
  const { user, ready: authReady } = useAuth();
  const navigate = useNavigate();
  const holdForProfile = useCompleteProfileGate("/checkout");
  const [address, setAddress] = useState<Address>(emptyAddress),
    [errors, setErrors] = useState<Partial<Address>>({}),
    [step, setStep] = useState(1),
    [payment, setPayment] = useState<PaymentId>("cod"),
    [save, setSave] = useState(false),
    [busy, setBusy] = useState(false),
    [placed, setPlaced] = useState<Order | null>(null),
    [checkingPincode, setCheckingPincode] = useState(false),
    [pinQuotes, setPinQuotes] = useState<{
      pickupPincode: string;
      deliveryPincode: string;
      weightKg: number;
      couriers: Array<{ courierId: number; courierName: string; rate: number | null; estimatedDays: string | null; etd: string | null; codAvailable: boolean }>;
    } | null>(null),
    [pinError, setPinError] = useState("");
  const checkServiceability = useServerFn(checkShippingServiceability);
  // One key per checkout attempt: a retried request returns the same order instead of a duplicate.
  const attemptKey = useRef(newKey());
  const placing = useRef(false);
  const t = totals(store.cart, store.promoPercent);

  // Orders belong to an account: send signed-out shoppers to log in, then back here.
  useEffect(() => {
    if (authReady && !user && !placed)
      navigate({ to: "/login", search: { next: "/checkout" }, replace: true });
  }, [authReady, user, placed, navigate]);

  // Prefill: this tab's draft first, otherwise the customer's default saved address.
  useEffect(() => {
    try {
      const draft = JSON.parse(sessionStorage.getItem("yearth-checkout") ?? "null");
      if (draft && Object.keys(emptyAddress).every((key) => typeof draft[key] === "string")) {
        setAddress(draft);
        return;
      }
    } catch {
      // Ignore an unreadable draft.
    }
    if (!user) return;
    let alive = true;
    supabase
      .from("yearth_addresses")
      .select("full_name, phone, line1, line2, city, state, pincode")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error("[checkout] Saved address could not be loaded:", error.message);
        if (!alive || !data) return;
        setAddress((current) =>
          Object.values(current).some((v) => v.trim())
            ? current
            : {
                fullName: data.full_name,
                phone: data.phone,
                address: [data.line1, data.line2].filter(Boolean).join(", "),
                city: data.city,
                state: data.state,
                pincode: data.pincode,
              },
        );
      });
    return () => {
      alive = false;
    };
  }, [user]);
  const update = (key: keyof Address, value: string) => {
    const next = { ...address, [key]: value };
    setAddress(next);
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (key === "pincode") {
      setPinQuotes(null);
      setPinError("");
    }
    try {
      sessionStorage.setItem("yearth-checkout", JSON.stringify(next));
    } catch {}
  };
  const checkPincode = async () => {
    if (!/^[1-9]\d{5}$/.test(address.pincode)) {
      setPinError("Enter a valid six-digit delivery PIN code first.");
      setPinQuotes(null);
      return;
    }
    setCheckingPincode(true);
    setPinError("");
    setPinQuotes(null);
    try {
      const result = await checkServiceability({
        data: {
          deliveryPincode: address.pincode,
          cod: payment === "cod",
          items: store.cart.map((line) => ({ productId: line.productId, quantity: line.quantity })),
          declaredValue: t.total,
        },
      });
      setPinQuotes(result);
      if (!result.couriers.length) setPinError("No Shiprocket courier is currently available for this PIN code and parcel profile.");
    } catch (error) {
      setPinError(error instanceof Error ? error.message : "Delivery availability could not be checked.");
    } finally {
      setCheckingPincode(false);
    }
  };

  const validate = () => {
    const e: Partial<Address> = {};
    Object.keys(address).forEach((key) => {
      if (!address[key as keyof Address].trim())
        e[key as keyof Address] = "This field is required.";
    });
    const digits = address.phone.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(digits)) e.phone = "Enter a valid 10-digit Indian phone number.";
    if (!/^[1-9]\d{5}$/.test(address.pincode)) e.pincode = "Enter a valid 6-digit pincode.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };
  const next = () => {
    if (step === 1 && !validate()) return;
    setStep(Math.min(3, step + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  /** Saves the delivery address to the customer's account ("Save this address" box). */
  const saveAddressToAccount = async () => {
    if (!user) return;
    const phone = tenDigits(address.phone);
    const { data: existing, error: readError } = await supabase
      .from("yearth_addresses")
      .select("id, line1, pincode")
      .eq("user_id", user.id);
    if (readError) throw readError;
    const line1 = address.address.trim().slice(0, 200);
    if (existing.some((a) => a.line1 === line1 && a.pincode === address.pincode)) return;
    const { error } = await supabase.from("yearth_addresses").insert({
      user_id: user.id,
      label: existing.length ? "Other" : "Home",
      full_name: address.fullName.trim(),
      phone,
      line1,
      city: address.city.trim(),
      state: address.state,
      pincode: address.pincode,
      is_default: existing.length === 0,
    });
    if (error) throw error;
  };

  const finish = async (order: Order) => {
    setPlaced(order);
    attemptKey.current = newKey();
    try {
      sessionStorage.removeItem("yearth-checkout");
    } catch {
      // Draft cleanup is best-effort.
    }
    if (save)
      await saveAddressToAccount().catch((error) => {
        console.error("[checkout] Address could not be saved:", error);
        toast.error("Your order is placed, but the address could not be saved to your account.");
      });
    await store.completeCheckout();
  };

  const place = async () => {
    if (busy || placing.current || !validate() || !store.cart.length) return;
    if (!user) {
      navigate({ to: "/login", search: { next: "/checkout" } });
      return;
    }
    placing.current = true;
    setBusy(true);
    try {
      let order: Order;
      try {
        order = await store.createOrder({ ...address }, "cod", attemptKey.current);
      } catch (error) {
        if (error instanceof CheckoutError && error.code) {
          attemptKey.current = newKey(); // nothing was created; the next attempt is a new request
          if (error.code === "PROFILE_INCOMPLETE") {
            navigate({ to: "/complete-profile", search: { next: "/checkout" } });
            return;
          }
        }
        toast.error(error instanceof Error ? error.message : "Your order could not be placed. Please try again.");
        return;
      }
      await finish(order);
    } finally {
      placing.current = false;
      setBusy(false);
    }
  };
  if (placed)
    return (
      <section className="container confirmation">
        <span className="confirmation-mark" aria-hidden="true" />
        <h1>Order placed. Good things are on their way.</h1>
        <p>
          <b>Order #{placed.id}</b>
        </p>
        <p>We have received your order and will update you as it ships.</p>
        <div className="confirmation-summary">
          <span>{placed.items.reduce((n, l) => n + l.quantity, 0)} items</span>
          <b>{money(placed.total)}</b>
          <span>
            {placed.shippingAddress?.fullName}, {placed.shippingAddress?.city}
          </span>
        </div>
        <Button size="lg" asChild>
          <Link to="/orders">
            View my orders
          </Link>
        </Button>
        <Link className="text-link" to="/shop">
          Continue shopping
        </Link>
      </section>
    );
  if (!authReady || !user || holdForProfile)
    return (
      <section className="container empty-state" aria-busy="true">
        <p>Preparing secure checkout…</p>
      </section>
    );
  if (!store.cart.length)
    return (
      <section className="container empty-state">
        <span className="empty-mark" aria-hidden="true" />
        <h1>Your bag is empty</h1>
        <p>Add a tee before checking out.</p>
        <Button asChild>
          <Link to="/shop">Shop all tees</Link>
        </Button>
      </section>
    );
  return (
    <section className="container standard-page checkout-page">
      <div className="checkout-progress" aria-label="Checkout progress">
        {["Bag", "Delivery", "Payment", "Review"].map((label, i) => (
          <div
            key={label}
            className={i === step ? "active" : i < step ? "complete" : ""}
            aria-current={i === step ? "step" : undefined}
          >
            {i === 0 ? (
              <Link to="/cart">
                <span>
                  <Check size={13} />
                </span>
                {label}
              </Link>
            ) : (
              <>
                <span>{i < step ? <Check size={13} /> : i + 1}</span>
                {label}
              </>
            )}
          </div>
        ))}
      </div>
      <div className="store-banner">
        Secure checkout. You can review everything before placing your order.
      </div>
      <div className="checkout-layout">
        <div>
          {step === 1 ? (
            <>
              <h1>Where should it go?</h1>
              <p className="page-subtitle">We deliver across India.</p>
              <form
                id="shipping-form"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  next();
                }}
                className="delivery-form"
              >
                {(["fullName", "phone", "address", "city", "state", "pincode"] as const).map(
                  (key) => (
                    <div
                      className={`form-field ${key === "address" || key === "fullName" ? "form-wide" : ""}`}
                      key={key}
                    >
                      <label htmlFor={key}>
                        {
                          {
                            fullName: "Full name",
                            phone: "Phone number",
                            address: "Address",
                            city: "City",
                            state: "State",
                            pincode: "PIN code",
                          }[key]
                        }{" "}
                        <span aria-hidden="true">*</span>
                      </label>
                      {key === "state" ? (
                        <select
                          id={key}
                          className="field"
                          value={address[key]}
                          onChange={(e) => update(key, e.target.value)}
                          aria-invalid={!!errors[key]}
                          aria-describedby={errors[key] ? `${key}-error` : undefined}
                        >
                          <option value="">Select your state</option>
                          {states.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id={key}
                          className="field"
                          type={key === "phone" ? "tel" : "text"}
                          autoComplete={
                            {
                              fullName: "name",
                              phone: "tel",
                              address: "street-address",
                              city: "address-level2",
                              pincode: "postal-code",
                            }[key]
                          }
                          inputMode={key === "pincode" ? "numeric" : undefined}
                          value={address[key]}
                          onChange={(e) => update(key, e.target.value)}
                          aria-invalid={!!errors[key]}
                          aria-describedby={errors[key] ? `${key}-error` : undefined}
                          placeholder={
                            {
                              fullName: "Your full name",
                              phone: "+91 98765 43210",
                              address: "House / building, street, area",
                              city: "Your city",
                              pincode: "6-digit pincode",
                            }[key]
                          }
                        />
                      )}{" "}
                      {errors[key] && (
                        <p id={`${key}-error`} className="field-error" role="alert">
                          {errors[key]}
                        </p>
                      )}
                    </div>
                  ),
                )}
                <div className="form-wide pin-panel space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <b>Check delivery availability</b>
                      <p className="text-sm text-muted-foreground">Pickup from PIN {pinQuotes?.pickupPincode ?? "799120"}. Check serviceability before continuing.</p>
                    </div>
                    <Button type="button" variant="outline" disabled={checkingPincode} onClick={() => void checkPincode()}>
                      {checkingPincode ? "Checking…" : "Check PIN code"}
                    </Button>
                  </div>
                  {pinError && <p className="field-error" role="status">{pinError}</p>}
                  {pinQuotes?.couriers.length ? (
                    <div className="space-y-1" aria-live="polite">
                      <p className="text-sm font-medium">Delivery is serviceable. Available courier quotes:</p>
                      {pinQuotes.couriers.slice(0, 3).map((courier) => (
                        <div key={courier.courierId} className="flex flex-wrap justify-between gap-2 text-sm">
                          <span>{courier.courierName}{courier.estimatedDays ? `, ${courier.estimatedDays} days` : ""}</span>
                          <b>{courier.rate === null ? "Rate unavailable" : `₹${courier.rate.toFixed(2)}`}</b>
                        </div>
                      ))}
                      <p className="text-xs text-muted-foreground">Rates are estimates from Shiprocket. The checkout shipping fee continues to follow your existing store settings.</p>
                    </div>
                  ) : null}
                </div>
                <label className="check-row form-wide">
                  <input
                    type="checkbox"
                    checked={save}
                    onChange={(e) => setSave(e.target.checked)}
                  />
                  Save this address for future orders
                </label>
                <Button size="lg" type="submit" className="full-button form-wide">
                  Continue to payment
                </Button>
              </form>
            </>
          ) : step === 2 ? (
            <>
              <h1>How will you pay?</h1>
              <p className="page-subtitle">Pay when your order reaches your door.</p>
              <div className="payment-options">
                {[["cod", "Cash on Delivery", "Pay at your doorstep", Wallet]].map(([id, label, desc, Icon]) => {
                  const I = Icon as typeof Wallet;
                  const method = id as PaymentId;
                  const unavailable = false;
                  return (
                    <label
                      key={String(id)}
                      className={`payment-option ${payment === id ? "selected" : ""}`}
                      aria-disabled={unavailable || undefined}
                      style={unavailable ? { opacity: 0.55, cursor: "not-allowed" } : undefined}
                    >
                      <input
                        type="radio"
                        name="payment"
                        value={String(id)}
                        checked={payment === id}
                        disabled={unavailable}
                        onChange={() => setPayment(method)}
                      />
                      <I size={23} />
                      <span>
                        <b>{String(label)}</b>
                        <small>{unavailable ? "Not available yet" : String(desc)}</small>
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="payment-notice">
                Cash on Delivery selected.
                <p>Pay when your order arrives.</p>
              </div>
              <Button size="lg" className="full-button" onClick={next}>
                Review order
              </Button>
            </>
          ) : (
            <>
              <h1>Check the details</h1>
              <p className="page-subtitle">Your order is placed when you press the button below.</p>
              <div className="review-address">
                <h3>Deliver to</h3>
                <b>{address.fullName}</b>
                <p>
                  {address.address}
                  <br />
                  {address.city}, {address.state} {address.pincode}
                  <br />
                  {address.phone}
                </p>
                <Button variant="link" onClick={() => setStep(1)}>
                  Edit delivery details
                </Button>
              </div>
              <div className="review-address">
                <h3>Payment method</h3>
                <p>
                  Cash on Delivery
                </p>
                <Button variant="link" onClick={() => setStep(2)}>
                  Change payment method
                </Button>
              </div>
              <Button size="lg" className="full-button" disabled={busy} onClick={place}>
                {busy ? "Placing order…" : `Place order, ${money(t.total)}`}
              </Button>
              <p className="info-note">
                Pay when your order arrives.
              </p>
            </>
          )}
          {step > 1 && (
            <Button variant="ghost" className="back-step" onClick={() => setStep(step - 1)}>
              <ArrowLeft />
              Back
            </Button>
          )}
        </div>
        <div>
          <Summary items>
            <Button
              size="lg"
              className="full-button"
              disabled={busy}
              onClick={step === 3 ? place : next}
            >
              {busy
                ? "Placing order…"
                : step === 1
                  ? "Continue to payment"
                  : step === 2
                    ? "Review order"
                    : `Place order, ${money(t.total)}`}
            </Button>
          </Summary>
          <Benefits />
        </div>
      </div>
    </section>
  );
}
