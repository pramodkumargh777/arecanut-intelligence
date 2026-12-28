import { CropGuide } from "../components/CropGuide";
import { CARDAMOM_GUIDE_DATA, PEPPER_GUIDE_DATA } from "../services/cropGuides";

export const PepperGuidePage = () => <CropGuide guide={PEPPER_GUIDE_DATA} />;
export const CardamomGuidePage = () => <CropGuide guide={CARDAMOM_GUIDE_DATA} />;
