import { ArrowDown, ArrowUp, ArrowUpRight, Bookmark, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ACCOUNT_LIMIT, sameFavourite, type FavouriteMarket } from "../../../../shared/accounts";
import { accountState, addFavourite, isFavourite, removeFavourite, reorderFavourites, useAccount } from "../../services/account";
import { defineCopy, useLanguage } from "../../services/language";
import { marketPath } from "../../services/markets";
import { track } from "../../services/track";
import { ACCOUNT_COPY } from "./accountCopy";
import { announce } from "./AccountHost";
import { Blank, Rates, Tool, TownAndVariety, useNames, type ViewProps } from "./parts";

const COPY = defineCopy({
  en: {
    none: "Start your watchlist", noneHint: "Choose a town and a variety below. You can also tap “Save to My markets” on any town page.",
    add: "Add market", addTitle: "Add a market", done: "Done", needTown: "Choose a town first.", have: (name: string) => `${name} is already in your list.`,
    added: (name: string) => `${name} added.`, removed: (name: string) => `${name} removed.`,
    count: (n: number) => `${n} of ${ACCOUNT_LIMIT}`, unit: "Latest rate from each source, ₹ per quintal",
    view: (name: string) => `Open ${name}`, up: (name: string) => `Move ${name} up`, down: (name: string) => `Move ${name} down`, remove: (name: string) => `Remove ${name}`,
    tips: { view: "Open market", up: "Move up", down: "Move down", remove: "Remove" },
  },
  kn: {
    none: "ನಿಮ್ಮ ಪಟ್ಟಿ ಶುರು ಮಾಡಿ", noneHint: "ಕೆಳಗೆ ಊರು ಮತ್ತು ತಳಿ ಆರಿಸಿ. ಯಾವುದೇ ಊರಿನ ಪುಟದಲ್ಲಿ “ನನ್ನ ಮಾರುಕಟ್ಟೆಗಳಿಗೆ ಸೇರಿಸಿ” ಒತ್ತಿಯೂ ಸೇರಿಸಬಹುದು.",
    add: "ಮಾರುಕಟ್ಟೆ ಸೇರಿಸಿ", addTitle: "ಮಾರುಕಟ್ಟೆ ಸೇರಿಸಿ", done: "ಮುಗಿಯಿತು", needTown: "ಮೊದಲು ಊರು ಆರಿಸಿ.", have: (name: string) => `${name} ಈಗಾಗಲೇ ಪಟ್ಟಿಯಲ್ಲಿದೆ.`,
    added: (name: string) => `${name} ಸೇರಿಸಲಾಗಿದೆ.`, removed: (name: string) => `${name} ತೆಗೆಯಲಾಗಿದೆ.`,
    count: (n: number) => `${ACCOUNT_LIMIT} ರಲ್ಲಿ ${n}`, unit: "ಪ್ರತಿ ಮೂಲದ ಇತ್ತೀಚಿನ ದರ, ಕ್ವಿಂಟಾಲ್‌ಗೆ ₹",
    view: (name: string) => `${name} ತೆರೆಯಿರಿ`, up: (name: string) => `${name} ಮೇಲಕ್ಕೆ ಸರಿಸಿ`, down: (name: string) => `${name} ಕೆಳಕ್ಕೆ ಸರಿಸಿ`, remove: (name: string) => `${name} ತೆಗೆಯಿರಿ`,
    tips: { view: "ಮಾರುಕಟ್ಟೆ ತೆರೆಯಿರಿ", up: "ಮೇಲಕ್ಕೆ", down: "ಕೆಳಕ್ಕೆ", remove: "ತೆಗೆಯಿರಿ" },
  },
});

/** Puts a removed market back where it was, in the list as it is now. */
async function restore(item: FavouriteMarket, index: number) {
  await addFavourite(item);
  const next = accountState().data.markets.filter((other) => !sameFavourite(other, item));
  next.splice(index, 0, item);
  await reorderFavourites(next);
}

export function MarketsView({ run, busy, adding, setAdding }: ViewProps) {
  const { language } = useLanguage();
  const copy = COPY[language], errors = ACCOUNT_COPY[language].errors, names = useNames();
  const { data } = useAccount(), { markets } = data;
  const [market, setMarket] = useState(""), [variety, setVariety] = useState("rashi");
  const [asked, setAsked] = useState(false);
  useEffect(() => { track("my_markets_opened"); }, []);
  const chosen = { market, variety }, have = Boolean(market) && isFavourite(chosen, data);
  const fault = have ? copy.have(names.of(chosen)) : asked && !market ? copy.needTown : "";
  function move(index: number, by: number) {
    const next = [...markets];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    void run(() => reorderFavourites(next));
  }
  function add(event: FormEvent) {
    event.preventDefault();
    setAsked(true);
    if (!market || have) return;
    void run(() => addFavourite(chosen)).then((done) => { if (done) { announce({ text: copy.added(names.of(chosen)) }); setMarket(""); setAsked(false); } });
  }
  function remove(item: FavouriteMarket, index: number) {
    void run(() => removeFavourite(item)).then((done) => {
      if (done) announce({ text: copy.removed(names.of(item)), undo: () => { restore(item, index).catch(() => announce({ text: errors.failed })); } });
    });
  }
  return <>
    {!markets.length && <Blank icon={<Bookmark size={24} />} title={copy.none}>{copy.noneHint}</Blank>}
    {(adding || !markets.length) && <section className="panel account-compose" id="account-compose"><h2>{copy.addTitle}</h2>
      <form className="account-form" onSubmit={add} noValidate>
        <TownAndVariety market={market} variety={variety} onMarket={setMarket} onVariety={setVariety} />
        <div className="account-form-actions"><button className="button-primary" aria-disabled={busy || have || undefined}>{copy.add}</button>
          {markets.length > 0 && <button type="button" className="button-secondary" onClick={() => setAdding(false)}>{copy.done}</button>}</div>
      </form>
      <p className="account-fault" role="alert">{fault}</p></section>}
    {markets.length > 0 && <section className="panel account-ledger">
      <p className="account-ledger-head"><span>{copy.unit}</span>{markets.length > ACCOUNT_LIMIT - 10 && <span>{copy.count(markets.length)}</span>}</p>
      <ol className="account-list" aria-busy={busy}>{markets.map((item, index) => {
        const name = names.of(item);
        return <li key={`${item.market}/${item.variety}`} className="account-row account-market">
          <div className="account-row-main"><h2><Link to={marketPath(item.market)}>{names.town(item.market)}</Link></h2>
            <p><strong>{names.variety(item.variety)}</strong><span>{names.district(item.market)}</span></p></div>
          <Rates item={item} />
          <div className="account-row-tools">
            <Tool label={copy.up(name)} tip={copy.tips.up} off={index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} aria-hidden="true" /></Tool>
            <Tool label={copy.down(name)} tip={copy.tips.down} off={index === markets.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} aria-hidden="true" /></Tool>
            <Link className="account-tool" to={marketPath(item.market)} aria-label={copy.view(name)} data-tip={copy.tips.view}><ArrowUpRight size={16} aria-hidden="true" /></Link>
            <Tool label={copy.remove(name)} tip={copy.tips.remove} danger onClick={() => remove(item, index)}><Trash2 size={16} aria-hidden="true" /></Tool>
          </div></li>;
      })}</ol></section>}
  </>;
}
