import { useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Link, useRouterState } from "@tanstack/react-router";
import { Search, UserRound, ShoppingBag, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CatalogueStatus, Modal, ProductGrid } from "./shared";
import { BagProvider, useBag } from "./bag-drawer";
import { LightRow, LightSwitch } from "./light-switch";
import { useStore } from "@/lib/store/state";
import { useAuth } from "@/lib/auth";
import { money, productColours, products, shopSettings } from "@/lib/store/catalogue";
import { designLabel, designPairs } from "@/lib/store/tees";
import { matchToolbar } from "@/lib/light";
import { gsap, useMotion } from "@/lib/motion";

const pages = [
  ["/collections", "Collections"],
  ["/about", "About"],
  ["/contact", "Contact"],
] as const;

const footerNav = [
  [
    "Shop",
    [
      ["/shop", "All tees"],
      ["/collections", "Collections"],
      ["/cart", "Your bag"],
    ],
  ],
  [
    "Help",
    [
      ["/help", "Help centre"],
      ["/shipping-returns", "Shipping and returns"],
      ["/orders", "Track an order"],
      ["/contact", "Contact"],
    ],
  ],
  [
    "YEARTH",
    [
      ["/about", "About"],
      ["/privacy", "Privacy"],
      ["/terms", "Terms"],
    ],
  ],
] as const;

/** The name with the line standing in its middle. */
export function Wordmark() {
  return (
    <Link to="/" className="wordmark" aria-label="THE YEARTH STORE home">
      <span>YEA</span>
      <span>RTH</span>
    </Link>
  );
}

/** Every tee ships free when each one alone passes the store's free shipping threshold. */
const allShipFree = () =>
  products.length > 0 && products.every((p) => p.price > shopSettings.freeShippingThreshold);

export function StoreShell({ children }: { children: ReactNode }) {
  return (
    <BagProvider>
      <ShellFrame>{children}</ShellFrame>
    </BagProvider>
  );
}

function ShellFrame({ children }: { children: ReactNode }) {
  const store = useStore();
  const { openBag } = useBag();
  const { user, signOut } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    if (!user) return setIsAdmin(false);
    let live = true;
    void supabase.rpc("is_admin").then(({ data }) => {
      if (live) setIsAdmin(data === true);
    });
    return () => {
      live = false;
    };
  }, [user]);
  const [menu, setMenu] = useState(false),
    [search, setSearch] = useState(false),
    [wish, setWish] = useState(false),
    [query, setQuery] = useState("");
  const count = store.cart.reduce((n, l) => n + l.quantity, 0);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const header = useRef<HTMLElement>(null);
  // Until the catalogue is here, assume the pairs, so the navigation does not move when it arrives.
  const paired = !store.catalogueReady || designPairs().length > 0;

  // The header leaves while reading down and returns on the way up.
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const el = header.current;
      if (!el) return;
      const y = window.scrollY;
      el.toggleAttribute("data-scrolled", y > 40);
      if (Math.abs(y - last) < 6) return;
      el.toggleAttribute("data-away", y > last && y > 320);
      last = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    header.current?.removeAttribute("data-away");
    matchToolbar();
  }, [path]);

  const term = query.trim().toLowerCase();
  const found = products.filter((p) =>
    [p.name, designLabel(p), ...productColours(p)].some((text) =>
      text.toLowerCase().includes(term),
    ),
  );
  const shopLinks = (
    <>
      <Link to="/shop" activeOptions={{ exact: true, includeSearch: true }}>
        Shop
      </Link>
      {paired && (
        <>
          <Link to="/shop" search={{ light: "night" }}>
            Night
          </Link>
          <Link to="/shop" search={{ light: "day" }}>
            Day
          </Link>
        </>
      )}
    </>
  );

  return (
    <>
      <a href="#content" className="skip-link">
        Skip to content
      </a>
      <aside className="announcement" aria-label="Shipping">
        {allShipFree()
          ? "Every tee ships free, anywhere in India"
          : `Free shipping on orders above ${money(shopSettings.freeShippingThreshold)}`}
      </aside>
      <header ref={header} className="site-header">
        <div className="header-inner">
          <button
            type="button"
            className="menu-toggle"
            aria-label="Open menu"
            aria-expanded={menu}
            onClick={() => setMenu(true)}
          >
            <span />
            <span />
          </button>
          <Wordmark />
          <nav className="desktop-nav" aria-label="Main navigation">
            {shopLinks}
            {pages.map(([to, label]) => (
              <Link key={to} to={to}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="header-tools">
            <LightSwitch />
            <button type="button" aria-label="Search products" onClick={() => setSearch(true)}>
              <Search />
            </button>
            <Link
              to={user ? "/account" : "/login"}
              className="tool-account"
              aria-label={user ? "Account" : "Login or sign up"}
            >
              <UserRound />
            </Link>
            <button
              type="button"
              className="tool-wish"
              aria-label={`Open wishlist, ${store.wishlist.length} saved`}
              onClick={() => setWish(true)}
            >
              <Heart className={store.wishlist.length ? "is-filled" : ""} />
            </button>
            <button
              type="button"
              className="bag-button"
              data-bag-target
              aria-label={`Shopping bag, ${count} items`}
              onClick={openBag}
            >
              <ShoppingBag />
              {count > 0 && (
                <span key={count} className="bag-count">
                  {count}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      <Footer />

      <Modal
        open={menu}
        onOpenChange={setMenu}
        title="Menu"
        full
        closeOnLink
        className="menu-modal"
      >
        <nav className="menu-links" aria-label="Menu">
          <Link to="/" activeOptions={{ exact: true }}>
            Home
          </Link>
          {shopLinks}
          {pages.map(([to, label]) => (
            <Link key={to} to={to}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="menu-foot">
          <LightRow />
          <div className="menu-aside">
            <Link to="/orders">My orders</Link>
            <Link to="/account">Account</Link>
            <Link to="/help">Help</Link>
            <button
              type="button"
              onClick={() => {
                setMenu(false);
                setWish(true);
              }}
            >
              Wishlist ({store.wishlist.length})
            </button>
            {isAdmin && <Link to="/admin">Admin panel</Link>}
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMenu(false);
                  void signOut();
                }}
              >
                Log out
              </button>
            ) : (
              <Link to="/login">Log in or sign up</Link>
            )}
          </div>
        </div>
      </Modal>

      <Modal
        open={search}
        onOpenChange={setSearch}
        title="Search"
        description="Look for a tee by name, colour or design number."
        full
        closeOnLink
        className="search-modal"
      >
        <input
          autoFocus
          type="search"
          className="search-field"
          aria-label="Search catalogue"
          placeholder="Try “olive”"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {!products.length ? (
          <CatalogueStatus empty="No products are available yet." />
        ) : found.length ? (
          <ProductGrid items={term ? found : found.slice(0, 8)} />
        ) : (
          <p className="search-none" role="status">
            Nothing matches “{query.trim()}”. Try a colour, or a name printed on a tee.
          </p>
        )}
      </Modal>

      <Modal
        open={wish}
        onOpenChange={setWish}
        title={`Your wishlist (${store.wishlist.length})`}
        full
        closeOnLink
        className="wish-modal"
      >
        {store.wishlist.length ? (
          <ProductGrid items={products.filter((p) => store.wishlist.includes(p.id))} />
        ) : (
          <div className="empty-state">
            <span className="empty-mark" aria-hidden="true" />
            <h2>Nothing saved yet</h2>
            <p>Tap the heart on any tee to keep it here.</p>
            <Button onClick={() => setWish(false)}>Keep browsing</Button>
          </div>
        )}
      </Modal>
    </>
  );
}

function Footer() {
  const root = useRef<HTMLElement>(null);
  // The line crosses the name as the page ends.
  useMotion(root, (el) => {
    const track = () => ({
      ease: "none",
      scrollTrigger: {
        trigger: el.querySelector(".footer-name"),
        start: "top bottom",
        end: "bottom bottom",
        scrub: 0.4,
      },
    });
    // x: 0 replaces the resting position from the stylesheet instead of adding to it.
    gsap.fromTo(
      el.querySelector(".footer-window"),
      { x: 0, xPercent: -100 },
      { x: 0, xPercent: -50, ...track() },
    );
    gsap.fromTo(
      el.querySelector(".footer-night"),
      { x: 0, xPercent: 100 },
      { x: 0, xPercent: 50, ...track() },
    );
  });
  return (
    <footer className="site-footer" ref={root}>
      <div className="footer-top container">
        <div className="footer-say">
          <p className="footer-line">Less noise. More you.</p>
          <LightRow />
        </div>
        <nav aria-label="Footer navigation">
          {footerNav.map(([title, links]) => (
            <div key={title}>
              <h2>{title}</h2>
              {links.map(([to, label]) => (
                <Link key={to} to={to}>
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <small>© {new Date().getFullYear()} THE YEARTH STORE</small>
      </div>
      <div className="footer-name" aria-hidden="true">
        <p className="footer-day" data-light="day">
          YEARTH
        </p>
        <div className="footer-window">
          <p className="footer-night" data-light="night">
            YEARTH
          </p>
        </div>
      </div>
    </footer>
  );
}
