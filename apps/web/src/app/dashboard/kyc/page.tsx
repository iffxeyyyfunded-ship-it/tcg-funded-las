"use client";

import { useState } from "react";
import { useAuthStore } from "@/stores/auth";
import toast from "react-hot-toast";

export default function KycPage() {
  const { user } = useAuthStore();
  const [kycStatus, setKycStatus] = useState<
    "pending" | "approved" | "rejected"
  >("pending");
  const [formData, setFormData] = useState({
    fullName: user?.fullName || "",
    phone: "",
    country: "",
    documentType: "passport",
    documentNumber: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // In real app, this would upload documents
    toast.success("KYC documents submitted successfully");
    setKycStatus("pending");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Identity Verification</h2>
        <p className="text-gray-400">Complete KYC to enable withdrawals</p>
      </div>

      {/* Status */}
      {kycStatus !== "pending" && (
        <div
          className={`glass p-6 rounded-xl ${
            kycStatus === "approved"
              ? "border-success-500/50"
              : "border-danger-500/50"
          }`}
        >
          <div className="flex items-center gap-4">
            <div className="text-4xl">
              {kycStatus === "approved" ? "✅" : "❌"}
            </div>
            <div>
              <h3
                className={`text-lg font-semibold ${
                  kycStatus === "approved"
                    ? "text-success-400"
                    : "text-danger-400"
                }`}
              >
                {kycStatus === "approved" ? "KYC Verified" : "KYC Rejected"}
              </h3>
              <p className="text-gray-400 text-sm">
                {kycStatus === "approved"
                  ? "Your identity has been verified. You can now request payouts."
                  : "Your documents were rejected. Please resubmit."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="glass p-6 rounded-xl space-y-6">
        <h3 className="text-white font-semibold">Personal Information</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={formData.fullName}
              onChange={(e) =>
                setFormData({ ...formData, fullName: e.target.value })
              }
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) =>
                setFormData({ ...formData, phone: e.target.value })
              }
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Country</label>
            <select
              value={formData.country}
              onChange={(e) =>
                setFormData({ ...formData, country: e.target.value })
              }
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white"
              required
            >
              <option value="">Select country</option>
              <option value="US">United States</option>
              <option value="UK">United Kingdom</option>
              <option value="DE">Germany</option>
              <option value="FR">France</option>
              <option value="IN">India</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
        </div>

        <h3 className="text-white font-semibold pt-4">Document Verification</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">
              Document Type
            </label>
            <select
              value={formData.documentType}
              onChange={(e) =>
                setFormData({ ...formData, documentType: e.target.value })
              }
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white"
            >
              <option value="passport">Passport</option>
              <option value="national_id">National ID</option>
              <option value="drivers_license">Driver's License</option>
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">
              Document Number
            </label>
            <input
              type="text"
              value={formData.documentNumber}
              onChange={(e) =>
                setFormData({ ...formData, documentNumber: e.target.value })
              }
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-2">
            Upload Document
          </label>
          <div className="border-2 border-dashed border-gray-700 rounded-lg p-8 text-center hover:border-primary-500 transition-colors cursor-pointer">
            <div className="text-4xl mb-2">📄</div>
            <p className="text-gray-400">Click to upload or drag and drop</p>
            <p className="text-gray-500 text-sm mt-1">
              PDF, JPG, PNG up to 10MB
            </p>
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition-colors"
        >
          Submit for Verification
        </button>
      </form>
    </div>
  );
}
