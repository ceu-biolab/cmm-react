import React from "react";
import { Link, useNavigate } from "react-router-dom";
import logo from "../assets/images/cmm-logo.png";
import compactLogo from "../assets/images/cmm-logo-reduced.png";
import ceu from "../assets/images/logo-ceu-blanco.png";
import { API_DOCS_URLS } from "../utils/searchOptions";

const Header = () => {
  const navigate = useNavigate();

  const goToMainWeb = () => {
    navigate("/");
  };

  return (
    <header>
      <section className="university-title-header">
        <a
          href="https://cembio.uspceu.es"
          target="_blank"
          rel="noopener noreferrer"
        >
          Center for Metabolomics and Bioanalysis{" "}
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
        <Link to="/" className="logo" onClick={goToMainWeb}>
          <picture>
            <source media="(max-width: 600px)" srcSet={compactLogo} />
            <img src={logo} alt="CEU Mass Mediator" />
          </picture>
        </Link>

        <nav className="button-container">
          <div className="dropdown">
            <button className="button">MS Search</button>
            <div className="dropdown-content">
              <ul>
                <li>
                  <Link to="/simple-search">Simple Search</Link>
                </li>
                <li>
                  <Link to="/batch-search">Batch Search</Link>
                </li>
                <li>
                  <Link to="/browse-search">Browse Search</Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="dropdown">
            <button className="button">LC-MS Search</button>
            <div className="dropdown-content">
              <ul>
                <li>
                  <Link to="/lc-ms-search">LC-MS Search</Link>
                </li>
                <li>
                  <Link to="/lc-ms-ms-search">LC-MS/MS Search</Link>
                </li>
                <li>
                  <Link to="/lc-im-ms-search">LC-IM-MS Search</Link>
                </li>
                <li>
                  <Link to="/ms-ms-search">MS/MS Search</Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="dropdown">
            <Link to="/gc-ms-search">
              <button className="button">GC-MS Search</button>
            </Link>
          </div>

          <div className="dropdown">
            <button className="button">CCS Search</button>
            <div className="dropdown-content">
              <ul>
                <li>
                  <Link to="/im-ms-search">IM-MS Search</Link>
                </li>
                <li>
                  <Link to="/lc-im-ms-search">LC-IM-MS Search</Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="dropdown">
            <button className="button">CE-MS Search</button>
            <div className="dropdown-content">
              <ul>
                <li>
                  <Link to="/ce-ms-eff-mob-search">CE-MS Effective Mobility</Link>
                </li>
                <li>
                  <Link to="/ce-ms-search-experimental-rmt">
                    CE-MS Experimental RMT
                  </Link>
                </li>
                <li>
                  <Link to="/ce-ms-mt-1-marker">CE-MS MT 1 Marker</Link>
                </li>
                <li>
                  <Link to="/ce-ms-mt-2-markers">CE-MS MT 2 Markers</Link>
                </li>
                <li>
                  <Link to="/ce-ms-rmt-1-marker">CE-MS RMT 1 Marker</Link>
                </li>
                <li>
                  <Link to="/ce-ms-rmt-2-markers">CE-MS RMT 2 Markers</Link>
                </li>
              </ul>
            </div>
          </div>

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
        >
          {" "}
          <img src={ceu} alt="CEU Logo" />
        </a>
      </section>
    </header>
  );
};

export default Header;
