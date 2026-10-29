import React from 'react';
import { useNavigate } from 'react-router-dom';

function Landing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-white text-gray-900">
      {/* Navigation */}
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-12">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#84cc16] text-2xl font-bold text-white">
            K
          </div>

          <div>
            <h1 className="text-lg font-bold tracking-tight">
              Khmer OCR Platform
            </h1>
            <p className="text-sm text-gray-500">
              Annotation Tool
            </p>
          </div>
        </div>

        <button
          onClick={() => navigate('/login')}
          className="rounded-full bg-[#84cc16] px-6 py-3 font-semibold text-gray-950 transition hover:bg-[#65a30d] hover:text-white"
        >
          Log in <span aria-hidden="true">→</span>
        </button>
      </nav>

      {/* Hero Section */}
      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-2 lg:px-12 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-lime-200 bg-lime-50 px-4 py-2 text-sm font-medium text-lime-800">
              <span className="h-2 w-2 rounded-full bg-[#84cc16]" />
              Preserving Khmer Heritage Through AI
            </span>

            <h2 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Bringing Khmer
              <span className="text-[#65a30d]"> Text </span>
              Into the
              <span className="block">Digital Future.</span>
            </h2>

            <p className="mt-6 max-w-xl text-lg leading-8 text-gray-600">
              Digitize, annotate, and preserve printed Khmer documents
              through a collaborative platform designed to support
              Khmer Optical Character Recognition (OCR) and AI research.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <button
                onClick={() => navigate('/login')}
                className="rounded-xl bg-[#84cc16] px-7 py-4 font-bold text-gray-950 shadow-lg shadow-lime-200 transition hover:-translate-y-1 hover:bg-[#65a30d] hover:text-white"
              >
                Get Started <span aria-hidden="true">→</span>
              </button>

              <a
                href="#about"
                className="rounded-xl border border-gray-200 px-7 py-4 font-semibold text-gray-700 transition hover:border-[#84cc16] hover:bg-lime-50"
              >
                Learn More
              </a>
            </div>

            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-gray-500">
              <span>✓ Khmer text digitization</span>
              <span>✓ Collaborative annotation</span>
              <span>✓ AI-ready datasets</span>
            </div>
          </div>

          {/* Visual Preview */}
          <div className="relative">
            <div className="absolute -inset-4 rounded-[2rem] bg-lime-100/70 blur-2xl" />

            <div className="relative rounded-3xl border border-gray-200 bg-white p-5 shadow-2xl shadow-gray-200/70 sm:p-8">
              <div className="flex items-center justify-between border-b border-gray-100 pb-5">
                <div>
                  <p className="text-sm font-semibold text-gray-900">
                    Document Workspace
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Khmer text annotation preview
                  </p>
                </div>

                <span className="rounded-full bg-lime-100 px-3 py-1 text-xs font-semibold text-lime-800">
                  Preview
                </span>
              </div>

              <div className="mt-6 rounded-2xl bg-gray-50 p-5 sm:p-7">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-red-400" />
                  <span className="h-3 w-3 rounded-full bg-yellow-400" />
                  <span className="h-3 w-3 rounded-full bg-green-400" />
                  <span className="ml-auto text-xs text-gray-400">
                    khmer-document.txt
                  </span>
                </div>

                <div className="mt-6 space-y-4">
                  <div className="h-3 w-3/4 rounded-full bg-gray-200" />
                  <div className="h-3 w-full rounded-full bg-gray-200" />
                  <div className="h-3 w-5/6 rounded-full bg-gray-200" />

                  <div className="rounded-xl border-2 border-[#84cc16] bg-lime-50 p-4">
                    <p className="text-sm font-semibold text-lime-900">
                      Annotation region
                    </p>
                    <p className="mt-2 text-sm leading-7 text-gray-700">
                      Khmer text is selected here for transcription
                      and annotation.
                    </p>
                    <div className="mt-3 h-2 w-2/3 rounded-full bg-lime-200" />
                  </div>

                  <div className="h-3 w-4/5 rounded-full bg-gray-200" />
                  <div className="h-3 w-1/2 rounded-full bg-gray-200" />
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-gray-50 p-4">
                <div>
                  <p className="text-sm font-semibold">Annotation workspace</p>
                  <p className="mt-1 text-xs text-gray-500">
                    Organize and prepare Khmer text data
                  </p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#84cc16] text-xl">
                  ✓
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* About Us */}
        <section id="about" className="bg-gray-50 py-20">
          <div className="mx-auto grid max-w-7xl gap-10 px-6 lg:grid-cols-2 lg:items-center lg:px-12">
            <div>
              <p className="font-bold uppercase tracking-[0.2em] text-[#65a30d]">
                About Us
              </p>

              <h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">
                Technology for the
                <span className="text-[#65a30d]"> Khmer Language.</span>
              </h2>
            </div>

            <div>
              <p className="text-lg leading-8 text-gray-600">
                We are building a collaborative platform to digitize and
                annotate printed Khmer text archives. Our mission is to
                preserve Khmer written resources and create high-quality
                datasets for Khmer OCR and AI language models.
              </p>

              <p className="mt-4 text-lg leading-8 text-gray-600">
                Through technology and collaboration, we aim to make
                Khmer text more accessible and support the future of
                Khmer language technology.
              </p>
            </div>
          </div>
        </section>

        {/* Why We Do It */}
        <section className="mx-auto max-w-7xl px-6 py-20 lg:px-12 lg:py-24">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div className="rounded-3xl bg-[#84cc16] p-8 sm:p-12">
              <span className="text-5xl" aria-hidden="true">📚</span>

              <h3 className="mt-6 text-3xl font-extrabold text-gray-950">
                Preserving Our Written Heritage
              </h3>

              <p className="mt-4 leading-8 text-gray-800">
                Every digitized document helps make Khmer knowledge
                easier to preserve, discover, and use for future
                generations.
              </p>
            </div>

            <div>
              <p className="font-bold uppercase tracking-[0.2em] text-[#65a30d]">
                Why We Do It
              </p>

              <h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">
                Making Khmer Documents
                <span className="text-[#65a30d]"> Accessible to Everyone.</span>
              </h2>

              <p className="mt-6 text-lg leading-8 text-gray-600">
                Many printed Khmer documents are difficult to search,
                read digitally, and use in modern AI development.
                By digitizing and annotating these documents, we can
                create valuable datasets that help improve Khmer OCR
                and support the development of Khmer language AI models.
              </p>

              <p className="mt-4 text-lg leading-8 text-gray-600">
                Our goal is to protect valuable written resources,
                make them easier to access, and contribute to a future
                where Khmer language technology can continue to grow.
              </p>
            </div>
          </div>
        </section>

        {/* Call to Action */}
        <section className="px-6 pb-20">
          <div className="mx-auto max-w-7xl rounded-3xl bg-gray-950 px-6 py-14 text-center sm:px-12 sm:py-16">
            <h2 className="text-3xl font-extrabold text-white sm:text-4xl">
              Help Build the Future of Khmer OCR
            </h2>

            <p className="mx-auto mt-4 max-w-2xl leading-7 text-gray-300">
              Join the effort to digitize Khmer documents and support
              the development of Khmer language technology.
            </p>

            <button
              onClick={() => navigate('/login')}
              className="mt-8 rounded-xl bg-[#84cc16] px-8 py-4 font-bold text-gray-950 transition hover:bg-lime-400"
            >
              Get Started →
            </button>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-100 px-6 py-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 text-sm text-gray-500 sm:flex-row sm:items-center sm:justify-between lg:px-12">
          <p className="font-semibold text-gray-700">
            Khmer OCR Platform
          </p>
          <p>
            Preserving Khmer written heritage through technology.
          </p>
          <p>© {new Date().getFullYear()} Khmer OCR Platform</p>
        </div>
      </footer>
    </div>
  );
}

export default Landing;