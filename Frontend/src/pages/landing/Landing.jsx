import React from 'react';
import { useNavigate } from 'react-router-dom';

function Landing() {
    const navigate = useNavigate();

    const teamMembers = [
        { id: "110286", name: "Chay Senghap", img: "/images/senghap.jpg" },
        { id: "110074", name: "Ly Srongchhay", img: "/images/srongchay.jpg" },
        { id: "110270", name: "Roth Sorayuth", img: "/images/yuth.jpg" },
        { id: "110007", name: "Heng Sreyka", img: "/images/sreyka.jpg" },
        { id: "110249", name: "Chan Veasna", img: "/images/veasna.jpg" },
        { id: "110085", name: "Sarong Kimsorng", img: "/images/kimsorng.jpg" },
    ];

    return (
        <div className="min-h-screen bg-white text-gray-900">
            {/* Navigation */}
            <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-12">
                <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#84cc16] text-2xl font-bold text-white">
                        K
                    </div>
                    <div>
                        <h1 className="text-lg font-bold tracking-tight">Khmer OCR Platform</h1>
                        <p className="text-sm text-gray-500">Annotation Tool</p>
                    </div>
                </div>

                <button
                    onClick={() => navigate('/login')}
                    className="rounded-full bg-[#84cc16] px-6 py-3 font-semibold text-gray-950 transition hover:bg-[#65a30d] hover:text-white"
                >
                    Log in <span aria-hidden="true">→</span>
                </button>
            </nav>

            <main>
                {/* Hero Section */}
                <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-2 lg:px-12 lg:py-24">
                    <div>
                        <span className="inline-flex items-center gap-2 rounded-full border border-lime-200 bg-lime-50 px-4 py-2 text-sm font-medium text-lime-800">
                            <span className="h-2 w-2 rounded-full bg-[#84cc16]" />
                            OCR for LLM Pre-Training
                        </span>

                        <h2 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                            Bringing Khmer
                            <span className="text-[#65a30d]"> Text </span>
                            Into the
                            <span className="block">Digital Future.</span>
                        </h2>

                        <p className="mt-6 max-w-xl text-lg leading-8 text-gray-600">
                            A web-based annotation tool for checking and correcting Khmer
                            images against their pre-filled text, building a verified
                            dataset of Khmer images paired with ground-truth text for
                            Khmer OCR and LLM pre-training.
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
                            <span>✓ Image and text correction</span>
                            <span>✓ Annotator and advisor roles</span>
                            <span>✓ JSON export</span>
                        </div>
                    </div>

                    {/* Visual Preview */}
                    <div className="relative">
                        <div className="absolute -inset-4 rounded-[2rem] bg-lime-100/70 blur-2xl" />

                        <div className="relative rounded-3xl border border-gray-200 bg-white p-5 shadow-2xl shadow-gray-200/70 sm:p-8">
                            <div className="flex items-center justify-between border-b border-gray-100 pb-5">
                                <div>
                                    <p className="text-sm font-semibold text-gray-900">Annotation Workspace</p>
                                    <p className="mt-1 text-xs text-gray-500">
                                        Compare the image with its pre-filled text
                                    </p>
                                </div>
                                <span className="rounded-full bg-lime-100 px-3 py-1 text-xs font-semibold text-lime-800">
                                    Preview
                                </span>
                            </div>

                            <div className="mt-6 rounded-2xl bg-gray-50 p-5 sm:p-6">
                                <div className="flex items-center justify-between text-xs text-gray-400">
                                    <span className="font-semibold text-gray-600">Image</span>
                                    <span>Index 0042</span>
                                </div>
                                <div className="mt-3 space-y-3 rounded-xl border border-dashed border-gray-300 bg-white p-4">
                                    <div className="h-3 w-3/4 rounded-full bg-gray-200" />
                                    <div className="h-3 w-full rounded-full bg-gray-200" />
                                    <div className="h-3 w-5/6 rounded-full bg-gray-200" />
                                </div>
                            </div>

                            <div className="mt-4 rounded-xl border-2 border-[#84cc16] bg-lime-50 p-4">
                                <p className="text-sm font-semibold text-lime-900">Pre-filled text (editable)</p>
                                <p className="mt-2 text-sm leading-7 text-gray-700">
                                    Review the text, fix any errors, then save the corrected version.
                                </p>
                                <div className="mt-3 h-2 w-2/3 rounded-full bg-lime-200" />
                            </div>

                            <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-gray-50 p-4">
                                <div>
                                    <p className="text-sm font-semibold">Save to database</p>
                                    <p className="mt-1 text-xs text-gray-500">
                                        Saved images are marked as corrected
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
                            <p className="font-bold uppercase tracking-[0.2em] text-[#65a30d]">About Us</p>
                            <h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">
                                Technology for the
                                <span className="text-[#65a30d]"> Khmer Language.</span>
                            </h2>
                        </div>

                        <div>
                            <p className="text-lg leading-8 text-gray-600">
                                We are Group 12, a team of six students from the Institute
                                of Digital Technology at CADT. We are building a web-based
                                annotation tool where annotators check Khmer images against
                                their pre-filled text, correct any errors, and save the
                                result, while an advisor assigns work and tracks progress.
                            </p>
                            <p className="mt-4 text-lg leading-8 text-gray-600">
                                Using this tool, we are producing a verified dataset of
                                Khmer images paired with ground-truth text, the groundwork
                                for a Khmer OCR system. Later, this dataset will be used to
                                fine-tune models and make printed Khmer archives usable for
                                LLM pre-training.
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
                                Every verified image and text pair helps make Khmer
                                knowledge easier to preserve, search, and use for future
                                generations.
                            </p>
                        </div>

                        <div>
                            <p className="font-bold uppercase tracking-[0.2em] text-[#65a30d]">Why We Do It</p>
                            <h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">
                                Making Khmer Documents
                                <span className="text-[#65a30d]"> Machine-Readable.</span>
                            </h2>
                            <p className="mt-6 text-lg leading-8 text-gray-600">
                                Khmer is a low-resource language, and clean Khmer text is
                                hard to find. Much of our literature and cultural knowledge
                                exists only in printed books and physical archives, where
                                machines cannot use it, so today's AI models struggle with
                                Khmer and often give incorrect answers.
                            </p>
                            <p className="mt-4 text-lg leading-8 text-gray-600">
                                By building a verified dataset, we help make printed Khmer
                                literature searchable, reduce errors in Khmer language AI,
                                and give researchers a reusable platform and clean data for
                                future fine-tuning and evaluation.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Team */}
                <section className="bg-gray-50 px-6 py-20 lg:px-12">
                    <div className="mx-auto max-w-7xl">
                        <div className="text-center">
                            <h2 className="text-3xl font-extrabold leading-tight">Our Team</h2>
                            <p className="mt-2 text-gray-500">
                                Group 12 · Institute of Digital Technology, CADT
                            </p>
                        </div>

                        <div className="mt-12 grid grid-cols-2 gap-6 md:grid-cols-3 ">
                            {teamMembers.map((member) => (
                                <div key={member.id} className="text-center">
                                    <img
                                        src={member.img}
                                        alt={member.name}
                                        className="mx-auto aspect-[3/4] w-full max-w-[9rem] rounded-2xl object-cover"
                                    />
                                    <h3 className="mt-3 font-semibold">{member.name}</h3>
                                    <p className="text-gray-500">IDTB{member.id}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Call to Action */}
                <section className="px-6 py-20">
                    <div className="mx-auto max-w-7xl rounded-3xl bg-gray-950 px-6 py-14 text-center sm:px-12 sm:py-16">
                        <h2 className="text-3xl font-extrabold text-white sm:text-4xl">
                            Help Build the Future of Khmer OCR
                        </h2>
                        <p className="mx-auto mt-4 max-w-2xl leading-7 text-gray-300">
                            Log in to review and correct Khmer images and help build a
                            verified dataset for Khmer OCR and LLM pre-training.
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
                    <p className="font-semibold text-gray-700">Khmer OCR Platform</p>
                    <p>OCR for LLM Pre-Training · Capstone I, Group 12</p>
                    <p>© {new Date().getFullYear()} Khmer OCR Platform</p>
                </div>
            </footer>
        </div>
    );
}

export default Landing;