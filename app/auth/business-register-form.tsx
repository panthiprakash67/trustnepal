"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type BusinessOption = {
  id: number;
  name: string;
  location: string | null;
};

type CategoryOption = {
  id: number;
  name: string;
};

type Props = Record<string, never>;

type RequestMode = "claim" | "new";

const BUCKET = "business-verification-documents";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-gray-900 outline-none focus:border-green-600";

const labelClass = "mb-1 block text-sm font-medium text-gray-700";

export default function BusinessRegisterForm(_: Props) {
  const [requestMode, setRequestMode] = useState<RequestMode>("claim");

  const [businesses, setBusinesses] = useState<BusinessOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [userId, setUserId] = useState("");

  const [businessId, setBusinessId] = useState("");
  const [businessSearch, setBusinessSearch] = useState("");
  const [businessDropdownOpen, setBusinessDropdownOpen] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");
  const [isMultiBranch, setIsMultiBranch] = useState(false);

  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  const [claimantName, setClaimantName] = useState("");
  const [claimantEmail, setClaimantEmail] = useState("");
  const [claimantPhone, setClaimantPhone] = useState("");
  const [claimantRole, setClaimantRole] = useState("");
  const [claimMessage, setClaimMessage] = useState("");

  const [proofFile, setProofFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadFormData() {
      setLoading(true);
      setError("");

      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session?.user) {
          if (active) setUserId("");
          return;
        }

        if (active) {
          setUserId(session.user.id);
          setClaimantEmail(session.user.email || "");
          setContactEmail(session.user.email || "");
        }

        const [
          { data: businessData, error: businessError },
          { data: categoryData, error: categoryError },
        ] = await Promise.all([
          supabase
            .from("businesses")
            .select("id, name, location")
            .eq("is_verified", false)
            .order("name", { ascending: true }),

          supabase
            .from("categories")
            .select("id, name")
            .order("name", { ascending: true }),
        ]);

        if (businessError) throw businessError;
        if (categoryError) throw categoryError;

        if (active) {
          setBusinesses((businessData || []) as BusinessOption[]);
          setCategories((categoryData || []) as CategoryOption[]);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load business registration details."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadFormData();

    return () => {
      active = false;
    };
  }, []);

  function handleProofChange(file: File | null) {
    setError("");
    setProofFile(null);

    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Please upload a PDF, JPG, PNG or WebP document.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("The verification document must not exceed 10 MB.");
      return;
    }

    setProofFile(file);
  }

  async function uploadProof(currentUserId: string): Promise<string> {
    if (!proofFile) {
      throw new Error("Please upload a verification document.");
    }

    const extension =
      proofFile.name.split(".").pop()?.toLowerCase() || "file";

    const safeExtension = /^[a-z0-9]+$/.test(extension)
      ? extension
      : "file";

    const filePath =
      `${currentUserId}/${Date.now()}-${crypto.randomUUID()}.${safeExtension}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(filePath, proofFile, {
        upsert: false,
        contentType: proofFile.type,
      });

    if (uploadError) {
      throw new Error("Proof document upload failed: " + uploadError.message);
    }

    return filePath;
  }

  const filteredBusinesses = businesses.filter((business) => {
    const search = businessSearch.trim().toLowerCase();

    if (!search) return true;

    return (
      business.name.toLowerCase().includes(search) ||
      (business.location || "").toLowerCase().includes(search)
    );
  });

  const selectedBusiness = businesses.find(
    (business) => String(business.id) === businessId
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!userId) {
      setError("Please log in before submitting a business request.");
      return;
    }

    if (!proofFile) {
      setError("Please upload a verification document.");
      return;
    }

    if (requestMode === "claim") {
      if (!businessId || !claimantName.trim() || !claimantEmail.trim()) {
        setError("Please complete all required claim details.");
        return;
      }
    } else {
      if (
        !businessName.trim() ||
        !categoryId ||
        !contactName.trim() ||
        !contactEmail.trim()
      ) {
        setError("Please complete all required business details.");
        return;
      }
    }

    setSubmitting(true);

    let uploadedPath: string | null = null;

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session?.user || session.user.id !== userId) {
        throw new Error("Your login session has expired. Please log in again.");
      }

      uploadedPath = await uploadProof(userId);

      if (requestMode === "claim") {
        const { error: insertError } = await supabase
          .from("business_claim_requests")
          .insert({
            business_id: Number(businessId),
            user_id: userId,
            claimant_name: claimantName.trim(),
            claimant_email: claimantEmail.trim(),
            claimant_phone: claimantPhone.trim() || null,
            claimant_role: claimantRole.trim() || null,
            message: claimMessage.trim() || null,
            proof_file_path: uploadedPath,
          });

        if (insertError) throw insertError;

        setMessage(
          "Your business claim request has been submitted successfully. The Trust Nepal Admin team will review it."
        );
        setBusinessId("");
        setClaimantName("");
        setClaimantPhone("");
        setClaimantRole("");
        setClaimMessage("");
      } else {
        const { error: insertError } = await supabase
          .from("business_registration_requests")
          .insert({
            user_id: userId,
            business_name: businessName.trim(),
            category_id: Number(categoryId),
            description: description.trim() || null,
            location: location.trim() || null,
            website: website.trim() || null,
            business_email: businessEmail.trim() || null,
            business_phone: businessPhone.trim() || null,
            google_maps_url: googleMapsUrl.trim() || null,
            is_multi_branch: isMultiBranch,
            contact_name: contactName.trim(),
            contact_email: contactEmail.trim(),
            contact_phone: contactPhone.trim() || null,
            proof_file_path: uploadedPath,
          });

        if (insertError) throw insertError;

        setMessage(
          "Your new business registration request has been submitted successfully. It will appear on The Trust Nepal after Admin approval."
        );
        setBusinessName("");
        setCategoryId("");
        setDescription("");
        setLocation("");
        setWebsite("");
        setBusinessEmail("");
        setBusinessPhone("");
        setGoogleMapsUrl("");
        setIsMultiBranch(false);
        setContactName("");
        setContactPhone("");
      }

      setProofFile(null);

      const fileInput = document.getElementById(
        "business-proof-file"
      ) as HTMLInputElement | null;

      if (fileInput) fileInput.value = "";
    } catch (err) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage
          .from(BUCKET)
          .remove([uploadedPath]);

        if (cleanupError) {
          console.error(
            "Unable to remove unused verification document:",
            cleanupError.message
          );
        }
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit your business request. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-600">
        Loading business registration form...
      </div>
    );
  }

  if (!userId) {
    return (
      <section className="space-y-5 rounded-xl border border-gray-200 bg-white p-5 sm:p-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            Business Registration
          </h2>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            Please log in to your account on The Trust Nepal before claiming an
            existing business or registering a new business. Your request
            will be reviewed by The Trust Nepal Admin team.
          </p>
        </div>

        <div className="rounded-lg bg-green-50 p-4 text-sm text-green-900">
          You can use your existing account on The Trust Nepal. If you do not have an
          account yet, create one first and then return here.
        </div>


      </section>
    );
  }

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-gray-900">
          Business Registration
        </h2>
        <p className="mt-1 text-sm leading-6 text-gray-600">
          Claim a business already listed on The Trust Nepal or submit a new
          business for Admin verification.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-lg bg-gray-100 p-1">
        <button
          type="button"
          onClick={() => {
            setRequestMode("claim");
            setError("");
            setMessage("");
          }}
          className={`rounded-md px-3 py-3 text-sm font-semibold ${
            requestMode === "claim"
              ? "bg-white text-green-800 shadow"
              : "text-gray-600"
          }`}
        >
          Claim Existing Business
        </button>
        <button
          type="button"
          onClick={() => {
            setRequestMode("new");
            setError("");
            setMessage("");
          }}
          className={`rounded-md px-3 py-3 text-sm font-semibold ${
            requestMode === "new"
              ? "bg-white text-green-800 shadow"
              : "text-gray-600"
          }`}
        >
          Register New Business
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {requestMode === "claim" ? (
          <>
            <div>
              <label className={labelClass}>Select Existing Business *</label>
              <div className="relative">
                <input
                  type="text"
                  value={
                    businessDropdownOpen
                      ? businessSearch
                      : selectedBusiness
                        ? `${selectedBusiness.name}${
                            selectedBusiness.location
                              ? ` — ${selectedBusiness.location}`
                              : ""
                          }`
                        : businessSearch
                  }
                  onChange={(event) => {
                    setBusinessSearch(event.target.value);
                    setBusinessId("");
                    setBusinessDropdownOpen(true);
                  }}
                  onFocus={() => {
                    setBusinessSearch("");
                    setBusinessDropdownOpen(true);
                  }}
                  onBlur={() => {
                    window.setTimeout(
                      () => setBusinessDropdownOpen(false),
                      150
                    );
                  }}
                  placeholder="Search business name or location..."
                  autoComplete="off"
                  required={!businessId}
                  className={inputClass}
                  role="combobox"
                  aria-expanded={businessDropdownOpen}
                  aria-controls="business-search-options"
                />

                {businessDropdownOpen && (
                  <div
                    id="business-search-options"
                    className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-gray-300 bg-white py-1 shadow-lg"
                  >
                    {filteredBusinesses.length > 0 ? (
                      filteredBusinesses.map((business) => (
                        <button
                          key={business.id}
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            setBusinessId(String(business.id));
                            setBusinessSearch("");
                            setBusinessDropdownOpen(false);
                          }}
                          className="block w-full px-3 py-2.5 text-left text-sm text-gray-900 hover:bg-green-50 focus:bg-green-50"
                        >
                          <span className="block font-medium">
                            {business.name}
                          </span>
                          {business.location && (
                            <span className="mt-0.5 block text-xs text-gray-600">
                              {business.location}
                            </span>
                          )}
                        </button>
                      ))
                    ) : (
                      <p className="px-3 py-3 text-sm text-gray-500">
                        No matching businesses found.
                      </p>
                    )}
                  </div>
                )}
              </div>
              {businesses.length === 0 && (
                <p className="mt-1 text-xs text-gray-500">
                  No unverified businesses are currently available to claim.
                </p>
              )}
            </div>

            <div>
              <label className={labelClass}>Your Full Name *</label>
              <input
                value={claimantName}
                onChange={(event) => setClaimantName(event.target.value)}
                required
                className={inputClass}
                placeholder="Full name"
              />
            </div>

            <div>
              <label className={labelClass}>Your Email Address *</label>
              <input
                type="email"
                value={claimantEmail}
                onChange={(event) => setClaimantEmail(event.target.value)}
                required
                className={inputClass}
                placeholder="name@example.com"
              />
            </div>

            <div>
              <label className={labelClass}>Your Phone Number</label>
              <input
                type="tel"
                value={claimantPhone}
                onChange={(event) => setClaimantPhone(event.target.value)}
                className={inputClass}
                placeholder="Phone number"
              />
            </div>

            <div>
              <label className={labelClass}>
                Your Role in the Business
              </label>
              <select
                value={claimantRole}
                onChange={(event) => setClaimantRole(event.target.value)}
                className={inputClass}
              >
                <option value="">Select your role</option>
                <option value="Owner">Owner</option>
                <option value="Co-owner">Co-owner</option>
                <option value="Authorized Representative">
                  Authorized Representative
                </option>
                <option value="Manager">Manager</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>Additional Message</label>
              <textarea
                value={claimMessage}
                onChange={(event) => setClaimMessage(event.target.value)}
                rows={3}
                maxLength={2000}
                className={inputClass}
                placeholder="Tell us briefly why you are authorized to claim this business."
              />
            </div>
          </>
        ) : (
          <>
            <div>
              <label className={labelClass}>Business Name *</label>
              <input
                value={businessName}
                onChange={(event) => setBusinessName(event.target.value)}
                required
                className={inputClass}
                placeholder="Enter business name"
              />
            </div>

            <div>
              <label className={labelClass}>Business Category *</label>
              <select
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                required
                className={inputClass}
              >
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Business Description</label>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                className={inputClass}
                placeholder="Brief description of the business"
              />
            </div>

            <div>
              <label className={labelClass}>Business Location</label>
              <input
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                className={inputClass}
                placeholder="City, district or full address"
              />
            </div>

            <div>
              <label className={labelClass}>Website</label>
              <input
                type="url"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
                className={inputClass}
                placeholder="https://example.com"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Business Email</label>
                <input
                  type="email"
                  value={businessEmail}
                  onChange={(event) => setBusinessEmail(event.target.value)}
                  className={inputClass}
                  placeholder="Business email"
                />
              </div>
              <div>
                <label className={labelClass}>Business Phone</label>
                <input
                  type="tel"
                  value={businessPhone}
                  onChange={(event) => setBusinessPhone(event.target.value)}
                  className={inputClass}
                  placeholder="Business phone"
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Google Maps Share Link</label>
              <input
                type="url"
                value={googleMapsUrl}
                onChange={(event) => setGoogleMapsUrl(event.target.value)}
                className={inputClass}
                placeholder="Paste Google Maps link"
              />
            </div>

            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={isMultiBranch}
                onChange={(event) => setIsMultiBranch(event.target.checked)}
                className="mt-1 h-4 w-4 rounded border-gray-300 text-green-700"
              />
              <span>This business operates from multiple branches.</span>
            </label>

            <div className="border-t border-gray-200 pt-4">
              <h3 className="font-semibold text-gray-900">
                Contact Person
              </h3>
            </div>

            <div>
              <label className={labelClass}>Contact Person Name *</label>
              <input
                value={contactName}
                onChange={(event) => setContactName(event.target.value)}
                required
                className={inputClass}
                placeholder="Full name"
              />
            </div>

            <div>
              <label className={labelClass}>Contact Email *</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(event) => setContactEmail(event.target.value)}
                required
                className={inputClass}
                placeholder="name@example.com"
              />
            </div>

            <div>
              <label className={labelClass}>Contact Phone</label>
              <input
                type="tel"
                value={contactPhone}
                onChange={(event) => setContactPhone(event.target.value)}
                className={inputClass}
                placeholder="Phone number"
              />
            </div>
          </>
        )}

        <div className="border-t border-gray-200 pt-4">
          <label className={labelClass}>
            Verification Document *
          </label>
          <input
            id="business-proof-file"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
            required
            onChange={(event) =>
              handleProofChange(event.target.files?.[0] || null)
            }
            className="block w-full min-w-0 text-sm text-gray-700 file:mr-3 file:rounded-lg file:border-0 file:bg-green-50 file:px-3 file:py-2 file:font-semibold file:text-green-800 hover:file:bg-green-100"
          />
          <p className="mt-2 text-xs leading-5 text-gray-500">
            Accepted formats: PDF, JPG, PNG and WebP. Maximum file size: 10 MB.
            Upload a document that supports your ownership or authorization.
          </p>
        </div>

        <div className="rounded-lg bg-amber-50 p-3 text-sm leading-5 text-amber-900">
          Submitting this form does not automatically verify the business.
          The Trust Nepal Admin must review and approve your request first.
        </div>

        <button
          type="submit"
          disabled={submitting || !proofFile}
          className="w-full rounded-lg bg-green-700 py-3 font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting
            ? "Submitting Request..."
            : requestMode === "claim"
              ? "Submit Business Claim"
              : "Submit New Business"}
        </button>
      </form>
    </section>
  );
}
