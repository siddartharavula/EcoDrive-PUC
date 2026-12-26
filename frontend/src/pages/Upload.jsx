import { container } from "../ui";

import React from "react";


import PucForm from "../components/PucForm";

const Upload = () => {
  return (
    <div className="min-h-[75dvh] bg-radial-[at_15%_0%] from-emerald-950/50 via-gray-900 to-gray-900 wrap-anywhere">

      <main className={container + " py-8 lg:py-10"}>

        <div className="mb-7">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
            Upload <span className="text-green-500">PUC Certificate</span>
          </h1>

          <p className="text-gray-400 mt-3">
            Enter the details exactly as they appear on the pollution certificate.
          </p>
        </div>

        <PucForm />

      </main>

    </div>
  );
};

export default Upload;
