import React from 'react'

function Landing() {
  return (
    <div>
        <div className='mt-8 mx-18 '>
            <header className='flex justify-between '> 
                <div className='text-[#84cc16] '>
                    <h1 className='text-2xl font-semibold'>Khmer OCR Platform <br /> Annotation tool</h1>
                </div>
                <div className='bg-[#84cc16] flex justify-center px-2 h-[40px] rounded-full w-[90px]'>
                    <button className='text-black font-bold text-xl'>Log in</button>
                </div>
            </header>
            <div className="mt-[50px] flex justify-between grid grid-cols-2">
                <div>
                    <h1 className="text-[38px] inline-flex items-center justify-center rounded-full border-2 border-[#84cc16]  px-5 py-2  font-bold   text-black transition-colors duration-300 hover:bg-[#84cc16] hover:text-white">
                     About us
                    </h1>
                    <p className='mt-6 text-[20px]'>
                        We are building a collaborative platform to digitize and annotate printed Khmer text archives. Our mission is to preserve Khmer written resources and create high-quality datasets for Khmer OCR and AI language models. Through technology and collaboration, we aim to make Khmer text more accessible and support the future of Khmer language technology.
                    </p>

                </div>
                <div>
                    hi
                </div>
                
            </div>

            <div className="mt-[50px] flex justify-between grid grid-cols-2">
                <div>
                    <h2 className='text-[38px] font-bold'>Why we do it</h2>

                    <p className='text-[20px]'>
                        We created this project to help preserve Khmer written heritage
                         and make Khmer text more accessible through technology. 
                         Many printed Khmer documents are difficult to search, read
                         digitally, and use for modern AI development. By digitizing
                         and annotating these documents, we can create high-quality datasets
                         that help improve Khmer Optical Character Recognition (OCR) and support
                         the development of Khmer language AI models.
                         Our goal is to protect valuable Khmer written resources,
                         make them easier to access, and contribute to the future of Khmer language technology.
                    </p>
                </div>
                <div>
                    <h1>hi</h1>
                </div>
            </div>

           
            
        </div>
    </div>
  )
}

export default Landing