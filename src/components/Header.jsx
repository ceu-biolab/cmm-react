import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import logo from "../assets/images/cmm-logo.png";
import compactLogo from "../assets/images/cmm-logo-reduced.png";
import ceu from "../assets/images/logo-ceu-blanco.png";
import { API_DOCS_URLS } from "../utils/searchOptions";

const NAV_GROUPS = [
  {
    id: "ms",
    label: "MS Search",
    items: [
      { to: "/simple-search", label: "Simple Search" },
      { to: "/batch-search", label: "Batch Search" },
      { to: "/browse-search", label: "Browse Search" },
    ],
  },
  {
    id: "lcms",
    label: "LC-MS Search",
    items: [
      { to: "/lc-ms-search", label: "LC-MS Search" },
      { to: "/lc-ms-ms-search", label: "LC-MS/MS Search" },
      { to: "/lc-im-ms-search", label: "LC-IM-MS Search" },
      { to: "/ms-ms-search", label: "MS/MS Search" },
    ],
  },
  {
    id: "gcms",
    label: "GC-MS Search",
    to: "/gc-ms-search",
  },
  {
    id: "ccs",
    label: "CCS Search",
    items: [
      { to: "/im-ms-search", label: "IM-MS Search" },
      { to: "/lc-im-ms-search", label: "LC-IM-MS Search" },
    ],
  },
  {
    id: "cems",
    label: "CE-MS Search",
    items: [
      { to: "/ce-ms-eff-mob-search", label: "CE-MS Effective Mobility" },
      { to: "/ce-ms-search-experimental-rmt", label: "CE-MS Experimental RMT" },
      { to: "/ce-ms-mt-1-marker", label: "CE-MS MT 1 Marker" },
      { to: "/ce-ms-mt-2-markers", label: "CE-MS MT 2 Markers" },
      { to: "/ce-ms-rmt-1-marker", label: "CE-MS RMT 1 Marker" },
      { to: "/ce-ms-rmt-2-markers", label: "CE-MS RMT 2 Markers" },
    ],
  },
];

const Header = () => {
  const location = useLocation();
  const navRef = useRef(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [suppressedMenu, setSuppressedMenu] = useState(null);

  useEffect(() => {
    setOpenMenu(null);
  }, [location.pathname]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (navRef.current && !navRef.current.contains(event.target)) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const toggleMenu = (groupId) => {
    setSuppressedMenu(null);
    setOpenMenu((prev) => (prev === groupId ? null : groupId));
  };

  const handleLinkSelect = (groupId) => {
    setOpenMenu(null);
    setSuppressedMenu(groupId);
  };

  return (
    <header>
      <section className="university-title-header">
        <a
          href="https://cembio.uspceu.es"
          target="_blank"
          rel="noopener noreferrer"
        >
          Center for Metabolomics and Bioanalysis
        </a>{" "}
        <span>|</span>{" "}
        <a
          href="https://www.uspceu.com"
          target="_blank"
          rel="noopener noreferrer"
        >
          Universidad CEU San Pablo
        </a>
      </section>
      <section className="header">
        <Link to="/" className="logo">
          <picture>
            <source media="(max-width: 600px)" srcSet={compactLogo} />
            <img src={logo} alt="CEU Mass Mediator" />
          </picture>
        </Link>

        <nav className="button-container" ref={navRef} aria-label="Primary navigation">
          {NAV_GROUPS.map((group) => {
            if (group.to) {
              const isActive = location.pathname === group.to;
              return (
                <Link
                  key={group.id}
                  to={group.to}
                  className={`button ${isActive ? "is-active" : ""}`.trim()}
                  aria-current={isActive ? "page" : undefined}
                >
                  {group.label}
                </Link>
              );
            }

            const isGroupActive = group.items.some(
              (item) => item.to === location.pathname
            );
            const isOpen = openMenu === group.id;
            const isSuppressed = suppressedMenu === group.id;

            return (
              <div
                key={group.id}
                className={`dropdown ${isOpen ? "is-open" : ""} ${
                  isSuppressed ? "is-suppressed" : ""
                }`.trim()}
                onMouseLeave={() => {
                  if (suppressedMenu === group.id) {
                    setSuppressedMenu(null);
                  }
                }}
              >
                <button
                  type="button"
                  className={`button ${isGroupActive ? "is-active" : ""}`.trim()}
                  aria-expanded={isOpen}
                  aria-haspopup="true"
                  onClick={() => toggleMenu(group.id)}
                >
                  {group.label}
                </button>
                <div className="dropdown-content">
                  <ul>
                    {group.items.map((item) => {
                      const isItemActive = location.pathname === item.to;
                      return (
                        <li key={item.to}>
                          <Link
                            to={item.to}
                            className={isItemActive ? "is-active" : undefined}
                            aria-current={isItemActive ? "page" : undefined}
                            onClick={() => handleLinkSelect(group.id)}
                          >
                            {item.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            );
          })}

          <a
            href={API_DOCS_URLS.swaggerUi}
            target="_blank"
            rel="noopener noreferrer"
            className="button"
          >
            API Docs
          </a>
        </nav>

        <a
          href="https://www.uspceu.com"
          target="_blank"
          rel="noopener noreferrer"
          className="button contact-button"
          aria-label="Universidad CEU San Pablo"
        >
          <img src={ceu} alt="CEU Logo" />
        </a>
      </section>
    </header>
  );
};

export default Header;
