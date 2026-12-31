import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { AppErrorBoundary } from "../components/AppErrorBoundary";
import { LoadingState } from "../components/State";
import { MarketDataPage } from "../pages/CooperativeMarketPage";
import { LanguageProvider } from "../services/language";

const HomePage = lazy(() => import("../pages/HomePage").then((module) => ({ default: module.HomePage })));
const SellOrHoldPage = lazy(() => import("../pages/SellOrHoldPage").then((module) => ({ default: module.SellOrHoldPage })));
const OverviewPage = lazy(() => import("../pages/OverviewPage").then((module) => ({ default: module.OverviewPage })));
const PricesPage = lazy(() => import("../pages/PricesPage").then((module) => ({ default: module.PricesPage })));
const AnalyticsPage = lazy(() => import("../pages/AnalyticsPage").then((module) => ({ default: module.AnalyticsPage })));
const ComparePage = lazy(() => import("../pages/ComparePage").then((module) => ({ default: module.ComparePage })));
const DataQualityPage = lazy(() => import("../pages/DataQualityPage").then((module) => ({ default: module.DataQualityPage })));
const HistoricalAnalyticsPage = lazy(() => import("../pages/HistoricalAnalyticsPage").then((module) => ({ default: module.HistoricalAnalyticsPage })));
const DecisionToolsPage = lazy(() => import("../pages/DecisionToolsPage").then((module) => ({ default: module.DecisionToolsPage })));
const IntelligencePage = lazy(() => import("../pages/IntelligencePage").then((module) => ({ default: module.IntelligencePage })));
const QualityInspectionsPage = lazy(() => import("../pages/QualityInspectionsPage").then((module) => ({ default: module.QualityInspectionsPage })));
const ForecastEvaluationPage = lazy(() => import("../pages/ForecastEvaluationPage").then((module) => ({ default: module.ForecastEvaluationPage })));
const SupplyPage = lazy(() => import("../pages/SupplyPage").then((module) => ({ default: module.SupplyPage })));
const AssistantPage = lazy(() => import("../pages/AssistantPage").then((module) => ({ default: module.AssistantPage })));
const WorkspacePage = lazy(() => import("../pages/WorkspacePage").then((module) => ({ default: module.WorkspacePage })));
const AccountPage = lazy(() => import("../pages/AccountPage").then((module) => ({ default: module.AccountPage })));
const VarietyHubPage = lazy(() => import("../pages/GuidePages").then((module) => ({ default: module.VarietyHubPage })));
const RashiChaliGuidePage = lazy(() => import("../pages/GuidePages").then((module) => ({ default: module.RashiChaliGuidePage })));
const NotFoundPage = lazy(() => import("../pages/NotFoundPage").then((module) => ({ default: module.NotFoundPage })));
const MarketPage = lazy(() => import("../pages/MarketPage").then((module) => ({ default: module.MarketPage })));
const MarketIndexPage = lazy(() => import("../pages/MarketPage").then((module) => ({ default: module.MarketIndexPage })));
const PepperPage = lazy(() => import("../pages/PepperPages").then((module) => ({ default: module.PepperPage })));
const PepperTownsPage = lazy(() => import("../pages/PepperPages").then((module) => ({ default: module.PepperTownsPage })));
const PepperTownPage = lazy(() => import("../pages/PepperPages").then((module) => ({ default: module.PepperTownPage })));
const PepperComparePage = lazy(() => import("../pages/PepperMarketPages").then((module) => ({ default: module.PepperComparePage })));
const PepperPricesPage = lazy(() => import("../pages/PepperMarketPages").then((module) => ({ default: module.PepperPricesPage })));
const PepperSellPage = lazy(() => import("../pages/PepperMarketPages").then((module) => ({ default: module.PepperSellPage })));
const CardamomPage = lazy(() => import("../pages/CardamomPages").then((module) => ({ default: module.CardamomPage })));
const CardamomComparePage = lazy(() => import("../pages/CardamomPages").then((module) => ({ default: module.CardamomComparePage })));
const CardamomPricesPage = lazy(() => import("../pages/CardamomPages").then((module) => ({ default: module.CardamomPricesPage })));
const CardamomSellPage = lazy(() => import("../pages/CardamomPages").then((module) => ({ default: module.CardamomSellPage })));
const CardamomGuidePage = lazy(() => import("../pages/CropGuidePages").then((module) => ({ default: module.CardamomGuidePage })));
const PepperGuidePage = lazy(() => import("../pages/CropGuidePages").then((module) => ({ default: module.PepperGuidePage })));
const ForecastsPage = lazy(() => import("../pages/ForecastsPage").then((module) => ({ default: module.ForecastsPage })));

export function App() {
  return (
    <LanguageProvider><BrowserRouter>
      <AppErrorBoundary><Routes>
        <Route element={<AppShell />}>
          <Route index element={<Suspense fallback={<LoadingState />}><HomePage /></Suspense>} />
          {/* The same rates screen at an address of its own per variety, for search engines and shared links. */}
          {/* Every grade, and the guide to the two main types: reference pages for searches such as "ರಾಶಿ ಚಾಲಿ ವ್ಯತ್ಯಾಸ". */}
          <Route path="variety" element={<Suspense fallback={<LoadingState />}><VarietyHubPage /></Suspense>} />
          <Route path="guide/rashi-vs-chali" element={<Suspense fallback={<LoadingState />}><RashiChaliGuidePage /></Suspense>} />
          <Route path="variety/:key" element={<Suspense fallback={<LoadingState />}><HomePage /></Suspense>} />
          {/* One page per town, for searches such as "Sirsi adike rate". */}
          <Route path="market" element={<Suspense fallback={<LoadingState />}><MarketIndexPage /></Suspense>} />
          <Route path="market/:slug" element={<Suspense fallback={<LoadingState />}><MarketPage /></Suspense>} />
          {/* Black pepper, which arecanut gardens grow on the palms: its price, one page per APMC, and a guide. */}
          <Route path="black-pepper" element={<Suspense fallback={<LoadingState />}><PepperPage /></Suspense>} />
          <Route path="black-pepper/towns" element={<Suspense fallback={<LoadingState />}><PepperTownsPage /></Suspense>} />
          <Route path="black-pepper/compare" element={<Suspense fallback={<LoadingState />}><PepperComparePage /></Suspense>} />
          <Route path="black-pepper/prices" element={<Suspense fallback={<LoadingState />}><PepperPricesPage /></Suspense>} />
          <Route path="black-pepper/sell-or-wait" element={<Suspense fallback={<LoadingState />}><PepperSellPage /></Suspense>} />
          <Route path="black-pepper/:slug" element={<Suspense fallback={<LoadingState />}><PepperTownPage /></Suspense>} />
          <Route path="guide/black-pepper" element={<Suspense fallback={<LoadingState />}><PepperGuidePage /></Suspense>} />
          {/* Cardamom, from the Spices Board's auctions. It is not sold in APMC yards, so it has no town pages. */}
          <Route path="cardamom" element={<Suspense fallback={<LoadingState />}><CardamomPage /></Suspense>} />
          <Route path="cardamom/compare" element={<Suspense fallback={<LoadingState />}><CardamomComparePage /></Suspense>} />
          <Route path="cardamom/prices" element={<Suspense fallback={<LoadingState />}><CardamomPricesPage /></Suspense>} />
          <Route path="cardamom/sell-or-wait" element={<Suspense fallback={<LoadingState />}><CardamomSellPage /></Suspense>} />
          <Route path="guide/cardamom" element={<Suspense fallback={<LoadingState />}><CardamomGuidePage /></Suspense>} />
          <Route path="sell-or-hold" element={<Suspense fallback={<LoadingState />}><SellOrHoldPage /></Suspense>} />
          <Route path="overview" element={<Suspense fallback={<LoadingState />}><MarketDataPage official={<OverviewPage />} /></Suspense>} />
          <Route path="prices" element={<Suspense fallback={<LoadingState />}><MarketDataPage official={<PricesPage />} /></Suspense>} />
          <Route path="monthly-trends" element={<Suspense fallback={<LoadingState />}><HistoricalAnalyticsPage /></Suspense>} />
          {/* Historical analytics merged into Monthly trends; old links and bookmarks still land there. */}
          <Route path="history" element={<HistoryRedirect />} />
          <Route path="decision-tools" element={<Suspense fallback={<LoadingState />}><DecisionToolsPage /></Suspense>} />
          <Route path="intelligence" element={<Navigate to="/intelligence/production" replace />} />
          <Route path="intelligence/quality" element={<Suspense fallback={<LoadingState />}><QualityInspectionsPage /></Suspense>} />
          <Route path="intelligence/:domain" element={<Suspense fallback={<LoadingState />}><IntelligencePage /></Suspense>} />
          <Route path="supply" element={<Suspense fallback={<LoadingState />}><SupplyPage /></Suspense>} />
          <Route path="forecasts" element={<Suspense fallback={<LoadingState />}><ForecastsPage /></Suspense>} />
          <Route path="forecasts/evaluation" element={<Suspense fallback={<LoadingState />}><ForecastEvaluationPage /></Suspense>} />
          <Route path="assistant" element={<Suspense fallback={<LoadingState />}><AssistantPage /></Suspense>} />
          <Route path="analytics" element={<Suspense fallback={<LoadingState />}><MarketDataPage official={<AnalyticsPage />} /></Suspense>} />
          <Route path="compare" element={<Suspense fallback={<LoadingState />}><MarketDataPage official={<ComparePage />} /></Suspense>} />
          <Route path="workspace" element={<Suspense fallback={<LoadingState />}><WorkspacePage /></Suspense>} />
          <Route path="account" element={<Suspense fallback={<LoadingState />}><AccountPage /></Suspense>} />
          <Route path="data-quality" element={<Suspense fallback={<LoadingState />}><DataQualityPage /></Suspense>} />
          <Route path="*" element={<Suspense fallback={<LoadingState />}><NotFoundPage /></Suspense>} />
        </Route>
      </Routes></AppErrorBoundary>
    </BrowserRouter></LanguageProvider>
  );
}

function HistoryRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: "/monthly-trends", search }} replace />;
}
