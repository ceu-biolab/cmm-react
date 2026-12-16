import { BrowserRouter as Router, Link, Route, Routes } from "react-router-dom";
import ScrollToTop from "../components/effects/ScrollToTop";
import Header from "../components/Header";
import Footer from "../components/Footer";
import MainWeb from "../pages/MainWeb";
import SimpleSearch from "../pages/msSearch/SimpleSearch";
import BatchSearch from "../pages/msSearch/BatchSearch";
import LcMsSearch from "../pages/lcmsSearch/LcMsSearch";
import LcMsMsSearch from "../pages/lcmsSearch/LcMsMsSearch";
import ImMsSearch from "../pages/ccsSearch/ImMsSearch";
import LcImMsSearch from "../pages/lcmsSearch/LcImMsSearch";
import BrowseSearch from "../pages/msSearch/BrowseSearch";
import MsMsSearch from "../pages/lcmsSearch/MsMsSearch";
import CeMsMt1Search from "../pages/cemsSearch/CeMsMt1Search";
import CeMsMt2Search from "../pages/cemsSearch/CeMsMt2Search";
import CeMsEffMobSearch from "../pages/cemsSearch/CeMsEffMobSearch";
import CeMsRmtSearch from "../pages/cemsSearch/CeMsRmtSearch";
import CeMsRmt1Search from "../pages/cemsSearch/CeMsRmt1Search";
import CeMsRmt2Search from "../pages/cemsSearch/CeMsRmt2Search";
import CompoundPage from "../pages/CompoundPage";
import GcMsSearch from "../pages/gcmsSearch/GcMsSearch";

const NotFoundPage = () => (
  <main className="page">
    <section className="outer-container not-found-page">
      <h1>Page not found</h1>
      <p>
        The requested route does not exist in CEU Mass Mediator. Use the navigation
        bar above or return to the home page to choose a search workflow.
      </p>
      <Link to="/" className="btn-primary">
        Back to Home
      </Link>
    </section>
  </main>
);

export const AppRoutes = () => (
  <>
    <ScrollToTop />
    <Header />
    <div className="main-content">
      <Routes>
        <Route path="/" element={<MainWeb />} />
        <Route path="/simple-search" element={<SimpleSearch />} />
        <Route path="/batch-search" element={<BatchSearch />} />
        <Route path="/lc-ms-search" element={<LcMsSearch />} />
        <Route path="/lc-ms-ms-search" element={<LcMsMsSearch />} />
        <Route path="/im-ms-search" element={<ImMsSearch />} />
        <Route path="/lc-im-ms-search" element={<LcImMsSearch />} />
        <Route path="/browse-search" element={<BrowseSearch />} />
        <Route path="/ms-ms-search" element={<MsMsSearch />} />
        <Route path="/gc-ms-search" element={<GcMsSearch />} />
        <Route path="/ce-ms-eff-mob-search" element={<CeMsEffMobSearch />} />
        <Route
          path="/ce-ms-search-experimental-rmt"
          element={<CeMsRmtSearch />}
        />
        <Route path="/ce-ms-mt-1-marker" element={<CeMsMt1Search />} />
        <Route path="/ce-ms-mt-2-markers" element={<CeMsMt2Search />} />
        <Route path="/ce-ms-rmt-1-marker" element={<CeMsRmt1Search />} />
        <Route path="/ce-ms-rmt-2-markers" element={<CeMsRmt2Search />} />
        <Route path="/compound/:id" element={<CompoundPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </div>
    <Footer />
  </>
);

const App = () => (
  <Router>
    <AppRoutes />
  </Router>
);

export default App;
