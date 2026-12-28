import { ArrowRight, Leaf, Scale } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { CARDAMOM_GUIDE_PATH, checkCardamomOffer, CURED_RECOVERY, curedFromFresh, type AuctionSummary } from "../services/cardamom";
import { defineCopy, useCopy } from "../services/language";
import { OfferMeter, UnitField } from "./PepperTools";
import { useSlidingPill } from "./useSlidingPill";

const COPY = defineCopy({
  en: {
    tools: "Calculators", offerTab: "Check an offer", freshTab: "Fresh or cured", guide: "Curing, sizes and grades: how to earn more",
    offerTitle: "Is this a fair price?", offerHint: "Enter what a trader offers you for dry cardamom.", offer: "Price offered", quantity: "Quantity", kgUnit: "kg", perKg: "₹/kg",
    verdicts: { above: "Above this week's auction average", about: "In line with this week's auctions", below: "Below average, but lots sold at this price", under_lowest: "Below every lot sold this week" },
    difference: (perKg: string, percent: string, less: boolean) => `${perKg} a kg (${percent}) ${less ? "less" : "more"} than the average.`, total: (total: string, kilos: string, less: boolean) => `On ${kilos} kg that is ${total} ${less ? "less" : "more"}.`,
    smaller: "Smaller or paler capsules earn less. If yours are bold and green, ask for more.",
    compareWith: (price: string) => `Compare with ${price} a kg`, lotWorth: (kilos: string, total: string) => `At this week's auction average, ${kilos} kg is worth ${total}.`, invalid: "Enter the quantity in kg.",
    week: "Auctions in the last 7 days", average: "Average", lowest: "Cheapest lot", highest: "Dearest lot", note: "Auction prices are at Puttady and Bodinayakanur. Transport and commission are not counted.",
    freshTitle: "Sell fresh, or cure it first?", freshHint: "What your fresh capsules become.", fresh: "Fresh capsules", dry: "Dry cardamom", worth: "Worth this week", range: (low: string, high: string, unit: string) => `${low} – ${high}${unit}`, kg: " kg",
    freshVerdict: (high: string) => `Above ${high} a kg, selling fresh pays more`, dryVerdict: (low: string) => `Below ${low}, curing brings in more, before its costs.`, freshInvalid: "Enter how many kilos of fresh capsules you have.",
    freshNote: `About ${CURED_RECOVERY.low}–${CURED_RECOVERY.high} kg of dry cardamom comes from 100 kg of fresh (ICAR-IISR). Curing costs are not counted.`,
  },
  kn: {
    tools: "ಲೆಕ್ಕಾಚಾರ", offerTab: "ಬೆಲೆ ಸರಿಯೇ?", freshTab: "ಹಸಿಯೋ, ಒಣಗಿಸಿಯೋ?", guide: "ಒಣಗಿಸುವುದು, ಗಾತ್ರ, ದರ್ಜೆ: ಹೆಚ್ಚು ಬೆಲೆ ಪಡೆಯುವುದು ಹೇಗೆ",
    offerTitle: "ಈ ಬೆಲೆ ಸರಿಯೇ?", offerHint: "ಒಣ ಏಲಕ್ಕಿಗೆ ವ್ಯಾಪಾರಿ ಹೇಳಿದ ಬೆಲೆ ಹಾಕಿ ನೋಡಿ.", offer: "ಹೇಳಿದ ಬೆಲೆ", quantity: "ಪ್ರಮಾಣ", kgUnit: "ಕೆ.ಜಿ.", perKg: "₹/ಕೆ.ಜಿ.",
    verdicts: { above: "ಈ ವಾರದ ಹರಾಜಿನ ಸರಾಸರಿಗಿಂತ ಹೆಚ್ಚು", about: "ಈ ವಾರದ ಹರಾಜಿಗೆ ಹೊಂದುತ್ತದೆ", below: "ಸರಾಸರಿಗಿಂತ ಕಡಿಮೆ, ಆದರೆ ಈ ದರಕ್ಕೂ ಮಾರಾಟವಾಗಿದೆ", under_lowest: "ಈ ವಾರ ಮಾರಾಟವಾದ ಎಲ್ಲ ಲಾಟ್‌ಗಿಂತ ಕಡಿಮೆ" },
    difference: (perKg: string, percent: string, less: boolean) => `ಸರಾಸರಿಗಿಂತ ಕೆ.ಜಿ.ಗೆ ${perKg} (${percent}) ${less ? "ಕಡಿಮೆ" : "ಹೆಚ್ಚು"}.`, total: (total: string, kilos: string, less: boolean) => `${kilos} ಕೆ.ಜಿ.ಗೆ ಒಟ್ಟು ${total} ${less ? "ಕಡಿಮೆ" : "ಹೆಚ್ಚು"}.`,
    smaller: "ಸಣ್ಣ ಅಥವಾ ಬಣ್ಣ ಮಾಸಿದ ಕಾಯಿಗೆ ಕಡಿಮೆ ಬೆಲೆ. ನಿಮ್ಮದು ದಪ್ಪ, ಹಸಿರು ಕಾಯಿಯಾದರೆ ಹೆಚ್ಚು ಕೇಳಿ.",
    compareWith: (price: string) => `ಕೆ.ಜಿ.ಗೆ ${price} ರೊಂದಿಗೆ ಹೋಲಿಸಿ`, lotWorth: (kilos: string, total: string) => `ಈ ವಾರದ ಹರಾಜಿನ ಸರಾಸರಿಯಲ್ಲಿ ${kilos} ಕೆ.ಜಿ.ಗೆ ${total} ಆಗುತ್ತದೆ.`, invalid: "ಪ್ರಮಾಣವನ್ನು ಕೆ.ಜಿ.ಯಲ್ಲಿ ಹಾಕಿ.",
    week: "ಕಳೆದ 7 ದಿನಗಳ ಹರಾಜು", average: "ಸರಾಸರಿ", lowest: "ಅತಿ ಕಡಿಮೆ ಲಾಟ್", highest: "ಅತಿ ಹೆಚ್ಚು ಲಾಟ್", note: "ಇದು ಪುಟ್ಟಡಿ ಮತ್ತು ಬೋಡಿನಾಯಕನೂರು ಹರಾಜಿನ ದರ. ಸಾಗಣೆ ಮತ್ತು ಕಮಿಷನ್ ಸೇರಿಲ್ಲ.",
    freshTitle: "ಹಸಿ ಮಾರಬೇಕೇ, ಒಣಗಿಸಬೇಕೇ?", freshHint: "ನಿಮ್ಮ ಹಸಿ ಕಾಯಿಯ ಲೆಕ್ಕ.", fresh: "ಹಸಿ ಕಾಯಿ", dry: "ಒಣ ಏಲಕ್ಕಿ", worth: "ಈ ವಾರದ ಮೌಲ್ಯ", range: (low: string, high: string, unit: string) => `${low} – ${high}${unit}`, kg: " ಕೆ.ಜಿ.",
    freshVerdict: (high: string) => `ಕೆ.ಜಿ.ಗೆ ${high} ಕ್ಕಿಂತ ಹೆಚ್ಚು ಸಿಕ್ಕರೆ ಹಸಿ ಮಾರುವುದೇ ಲಾಭ`, dryVerdict: (low: string) => `${low} ಕ್ಕಿಂತ ಕಡಿಮೆ ಇದ್ದರೆ, ಒಣಗಿಸಿದರೆ ಹೆಚ್ಚು ಹಣ (ಒಣಗಿಸುವ ಖರ್ಚು ಸೇರಿಲ್ಲ).`, freshInvalid: "ನಿಮ್ಮ ಬಳಿ ಎಷ್ಟು ಕೆ.ಜಿ. ಹಸಿ ಕಾಯಿ ಇದೆ ಎಂದು ಹಾಕಿ.",
    freshNote: `100 ಕೆ.ಜಿ. ಹಸಿ ಕಾಯಿಯಿಂದ ಸುಮಾರು ${CURED_RECOVERY.low}–${CURED_RECOVERY.high} ಕೆ.ಜಿ. ಒಣ ಏಲಕ್ಕಿ (ಐಸಿಎಆರ್-ಐಐಎಸ್‌ಆರ್). ಒಣಗಿಸುವ ಖರ್ಚು ಸೇರಿಲ್ಲ.`,
  },
});

const rupees = (value: number) => `₹${Math.round(Math.abs(value)).toLocaleString("en-IN")}`;
const number = (value: number) => Math.round(value).toLocaleString("en-IN");

/** An offer against the week's auctions, and what fresh capsules are worth cured. */
export function CardamomTools({ week }: { week: AuctionSummary }) {
  const t = useCopy(COPY);
  const [offer, setOffer] = useState("");
  const [quantity, setQuantity] = useState("50");
  const [fresh, setFresh] = useState("100");
  const [tab, setTab] = useState<"offer" | "green">("offer");
  const pill = useSlidingPill<HTMLDivElement>(`${tab}|${t.offerTab}`);
  const kilos = Number(quantity), check = checkCardamomOffer(Number(offer), kilos, week), cured = curedFromFresh(Number(fresh), week.average);
  const less = check ? check.difference < 0 : false;
  const tone = check?.verdict === "under_lowest" ? "bad" : check?.verdict === "below" ? "warn" : "good";
  return <div className="pepper-tools" data-tab={tab}>
    <div ref={pill} className="fx-segmented pepper-tabs" role="group" aria-label={t.tools}>
      <button type="button" aria-pressed={tab === "offer"} onClick={() => setTab("offer")}>{t.offerTab}</button>
      <button type="button" aria-pressed={tab === "green"} onClick={() => setTab("green")}>{t.freshTab}</button></div>
    <section className="panel pepper-tool" data-tool="offer" aria-labelledby="cardamom-offer">
      <header><Scale size={18} aria-hidden="true" /><div><h2 id="cardamom-offer">{t.offerTitle}</h2><p>{t.offerHint}</p></div></header>
      <div className="pepper-fields crop-two-fields">
        <UnitField label={t.offer} unit={t.perKg} value={offer} onChange={setOffer} max={20000} />
        <UnitField label={t.quantity} unit={t.kgUnit} value={quantity} onChange={setQuantity} max={100000} />
      </div>
      <div className={`pepper-result${check ? ` is-${tone}` : ""}`} role="status">
        {check ? <>
          <strong>{t.verdicts[check.verdict]}</strong>
          <OfferMeter percent={check.percent} fair={rupees(week.average)} />
          {check.verdict !== "about" && <p>{t.difference(rupees(check.difference), `${Math.round(Math.abs(check.percent))}%`, less)} {t.total(rupees(check.total), number(kilos), less)}</p>}
          {check.verdict === "below" && <p>{t.smaller}</p>}
        </> : kilos > 0 ? <><strong>{t.compareWith(rupees(week.average))}</strong><p>{t.lotWorth(number(kilos), rupees(week.average * kilos))}</p></> : <p>{t.invalid}</p>}
      </div>
      <dl className="pepper-facts" aria-label={t.week}>
        <div><dt>{t.highest}</dt><dd>{rupees(week.maximum)}</dd></div>
        <div><dt>{t.average}</dt><dd>{rupees(week.average)}</dd></div>
        {week.minimum !== null && <div><dt>{t.lowest}</dt><dd>{rupees(week.minimum)}</dd></div>}
      </dl>
      <p className="panel-note">{t.note}</p>
    </section>
    <section className="panel pepper-tool" data-tool="green" aria-labelledby="cardamom-fresh">
      <header><Leaf size={18} aria-hidden="true" /><div><h2 id="cardamom-fresh">{t.freshTitle}</h2><p>{t.freshHint}</p></div></header>
      <div className="pepper-fields pepper-fields-one"><UnitField label={t.fresh} unit={t.kgUnit} value={fresh} onChange={setFresh} max={1000000} /></div>
      <dl className="pepper-facts">
        <div><dt>{t.dry}</dt><dd>{cured ? t.range(number(cured.low.cured), number(cured.high.cured), t.kg) : "—"}</dd></div>
        <div><dt>{t.worth}</dt><dd>{cured ? t.range(rupees(cured.low.value), rupees(cured.high.value), "") : "—"}</dd></div>
      </dl>
      <div className={`pepper-result${cured ? " is-good" : ""}`} role="status">{cured
        ? <><strong>{t.freshVerdict(rupees(cured.high.fresh_price))}</strong><p>{t.dryVerdict(rupees(cured.low.fresh_price))}</p></> : <p>{t.freshInvalid}</p>}</div>
      <p className="panel-note">{t.freshNote}</p>
      <Link className="pepper-guide-link" to={CARDAMOM_GUIDE_PATH}>{t.guide}<ArrowRight size={16} aria-hidden="true" /></Link>
    </section>
  </div>;
}
