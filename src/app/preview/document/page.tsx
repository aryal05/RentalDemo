'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState, Suspense } from 'react';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';

function DocumentPreviewContent() {
  const searchParams = useSearchParams();
  const documentUrl = searchParams.get('url');
  const documentType = searchParams.get('type') || 'image';
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!documentUrl) {
      setError('No document URL provided');
      setLoading(false);
    } else {
      setLoading(false);
    }
  }, [documentUrl]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-[3px] border-[#2c766e] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !documentUrl) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center p-8">
          <div className="text-6xl mb-4">📄</div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Document Not Found</h1>
          <p className="text-gray-600">{error || 'Please provide a valid document URL'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-[#1f7668] to-[#2c766e] px-6 py-4">
            <h1 className="text-xl font-bold text-white">Document Preview</h1>
            <p className="text-white/80 text-sm mt-1">
              {documentType === 'pdf' ? 'PDF Document' : 'Image Document'}
            </p>
          </div>
          
          <div className="p-6">
            {documentType === 'pdf' ? (
              <div className="w-full h-[80vh]">
                <iframe
                  src={documentUrl}
                  className="w-full h-full border-0 rounded-lg"
                  title="PDF Preview"
                />
              </div>
            ) : (
              <div className="flex justify-center">
                <img
                  src={documentUrl}
                  alt="Document Preview"
                  className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-md"
                  onError={() => setError('Failed to load image')}
                />
              </div>
            )}
          </div>

          <div className="bg-gray-50 px-6 py-4 border-t">
            <div className="flex flex-wrap gap-3 justify-between items-center">
              <a
                href={documentUrl}
                download
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#1f7668] text-white rounded-lg hover:bg-[#166358] transition font-medium"
              >
                <span className="material-symbols-outlined text-[20px]">download</span>
                Download Document
              </a>
              <button
                onClick={() => window.close()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition font-medium"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
                Close Preview
              </button>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default function DocumentPreview() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-[3px] border-[#2c766e] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <DocumentPreviewContent />
    </Suspense>
  );
}
