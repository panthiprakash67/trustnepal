"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

export default function ContentCopyrightNotice() {
  const [isOpen, setIsOpen] = useState(true);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 px-4 py-6"
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="content-copyright-notice-title"
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="सूचना बन्द गर्नुहोस्"
          title="बन्द गर्नुहोस्"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition hover:bg-gray-200 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <X size={22} />
        </button>

        <div className="pr-10">
          <p className="text-sm font-bold uppercase tracking-wide text-[#003893]">
            The Trust Nepal
          </p>
          <h2
            id="content-copyright-notice-title"
            className="mt-2 text-xl font-extrabold leading-snug text-gray-900 sm:text-2xl"
          >
            महत्त्वपूर्ण सूचना तथा सामग्रीसम्बन्धी जानकारी
          </h2>
        </div>

        <div className="mt-5 space-y-4 text-justify text-sm leading-7 text-gray-700 sm:text-base">
          <p>
            The Trust Nepal एक स्वतन्त्र Business Discovery &amp; Customer
            Review Platform हो। हाम्रो प्लेटफर्ममा सूचीबद्ध व्यवसायहरूको
            पहिचान तथा जानकारी प्रस्तुत गर्ने उद्देश्यले केही व्यवसायसम्बन्धी
            तस्बिरहरू आधिकारिक वेबसाइट, Facebook Page तथा अन्य सार्वजनिक रूपमा
            उपलब्ध अनलाइन स्रोतहरूबाट प्राप्त गरी प्रयोग गरिएका हुन सक्छन्।
          </p>

          <p>
            यदि तपाईं कुनै व्यवसायका प्रतिनिधि, तस्बिर वा सामग्रीका
            अधिकारधनी हुनुहुन्छ र हाम्रो वेबसाइटमा प्रकाशित कुनै तस्बिर वा
            सामग्रीको प्रयोगप्रति आपत्ति, प्रतिलिपि अधिकार (Copyright)
            सम्बन्धी दाबी वा अन्य कुनै उचित गुनासो छ भने कृपया हामीलाई
            जानकारी गराउनुहोस्।
          </p>

          <p>
            प्राप्त गुनासो तथा अनुरोधलाई प्राथमिकताका साथ समीक्षा गरी आवश्यक
            परेमा सम्बन्धित सामग्री यथाशीघ्र हटाउने वा प्रतिस्थापन गर्नेछौँ।
          </p>
        </div>

        <div className="mt-6 rounded-xl bg-blue-50 p-4">
          <p className="text-sm font-bold text-gray-900">सम्पर्क इमेल</p>
          <a
            href="mailto:founder.trustnepal@gmail.com"
            className="mt-1 inline-block break-all text-sm font-semibold text-[#003893] underline underline-offset-2"
          >
            founder.trustnepal@gmail.com
          </a>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="rounded-full bg-[#003893] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#002b70] focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2"
          >
            बुझें, अगाडि बढ्नुहोस्
          </button>
        </div>
      </section>
    </div>
  );
}
