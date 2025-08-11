import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, onAuthStateChanged, signInAnonymously, signInWithPopup, GoogleAuthProvider, OAuthProvider, signOut } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, onSnapshot, collection, query, where, addDoc, getDocs } from 'firebase/firestore';

// Global variables for Firebase and App ID, automatically provided by the environment
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

// Initialize Firebase only once
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Tailwind CSS classes for consistent styling
const tailwind = `
    .bg-gray-200 { background-color: #e5e7eb; }
    .bg-white { background-color: #ffffff; }
    .bg-blue-600 { background-color: #2563eb; }
    .hover\\:bg-blue-700:hover { background-color: #1d4ed8; }
    .text-gray-800 { color: #1f2937; }
    .text-white { color: #ffffff; }
    .text-blue-600 { color: #2563eb; }
    .border-blue-600 { border-color: #2563eb; }
    .focus\\:ring-blue-500:focus { --tw-ring-color: #3b82f6; }
    .focus\\:border-blue-700:focus { border-color: #1d4ed8; }
    .rounded-3xl { border-radius: 1.5rem; }
    .shadow-2xl { --tw-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25); box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow); }

    /* Dark mode classes */
    body.dark {
        background-color: #1a202c;
        color: #e2e8f0;
    }
    .dark .bg-white {
        background-color: #2d3748;
    }
    .dark .text-gray-800 {
        color: #e2e8f0;
    }
    .dark .bg-gray-200 {
        background-color: #1a202c;
    }
    .dark .text-gray-600 {
        color: #cbd5e0;
    }
    .dark .bg-gray-50 {
        background-color: #4a5568;
    }
    .dark .border {
        border-color: #4a5568;
    }
    .dark .placeholder-gray-400::placeholder {
        color: #a0aec0;
    }
    .dark .loading-animation {
        border-top-color: #63b3ed;
        border-right-color: transparent;
    }
    .dark .worksheet-card {
        border-left-color: #63b3ed;
    }
    .dark .hover\\:bg-blue-700:hover {
        background-color: #4299e1;
    }
    /* Social login buttons */
    .google-btn { background-color: #4285F4; }
    .google-btn:hover { background-color: #3367D6; }
    .microsoft-btn { background-color: #F15325; }
    .microsoft-btn:hover { background-color: #E2471C; }
    .social-icon { width: 24px; height: 24px; margin-right: 1rem; }
`;

// Helper function to show custom modal alerts
const showAlert = (title, message) => {
    const modal = document.getElementById('custom-modal');
    if (modal) {
        document.getElementById('modal-title').textContent = title;
        document.getElementById('modal-message').textContent = message;
        modal.classList.remove('hidden');
    }
};

const Modal = () => (
    <div id="custom-modal" className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full hidden">
        <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3 text-center">
                <h3 className="text-lg leading-6 font-medium text-gray-900" id="modal-title"></h3>
                <div className="mt-2 px-7 py-3">
                    <p className="text-sm text-gray-500" id="modal-message"></p>
                </div>
                <div className="items-center px-4 py-3">
                    <button id="modal-close-btn" className="px-4 py-2 bg-blue-500 text-white text-base font-medium rounded-md w-full shadow-sm hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-300">
                        Close
                    </button>
                </div>
            </div>
        </div>
    </div>
);

// Function to render markdown to HTML
const renderMarkdown = (markdownText) => {
    if (!markdownText) return '';
    const lines = markdownText.split('\n');
    let html = '';
    let inList = false;

    lines.forEach(line => {
        const trimmedLine = line.trim();

        if (trimmedLine.startsWith('# ')) {
            if (inList) html += `</ul>`;
            html += `<h1 class="text-3xl font-bold mb-4">${line.substring(2)}</h1>`;
            inList = false;
        } else if (trimmedLine.startsWith('## ')) {
            if (inList) html += `</ul>`;
            html += `<h2 class="text-2xl font-bold mt-6 mb-3">${line.substring(3)}</h2>`;
            inList = false;
        } else if (trimmedLine.startsWith('### ')) {
            if (inList) html += `</ul>`;
            html += `<h3 class="text-xl font-semibold mt-4 mb-2">${line.substring(4)}</h3>`;
            inList = false;
        } else if (trimmedLine.match(/^\d+\./)) {
            if (!inList) {
                html += `<ol class="list-decimal list-inside ml-4">`;
                inList = true;
            }
            html += `<li>${line.substring(2).trim()}</li>`;
        } else if (trimmedLine.startsWith('* ') || trimmedLine.startsWith('- ')) {
            if (!inList) {
                html += `<ul class="list-disc list-inside ml-4">`;
                inList = true;
            }
            html += `<li>${line.substring(2).trim()}</li>`;
        } else {
            if (inList) {
                html += `</ul>`;
                inList = false;
            }
            if (trimmedLine !== '') {
                html += `<p class="mb-2">${line}</p>`;
            }
        }
    });

    if (inList) {
        html += `</ul>`;
    }

    return html;
};

// --- React Components ---

// Login/Signup Component
const Auth = ({ onAuthSuccess }) => {
    const [error, setError] = useState('');

    const handleSocialSignIn = async (providerName) => {
        setError('');
        let provider;
        if (providerName === 'google') {
            provider = new GoogleAuthProvider();
        } else if (providerName === 'microsoft') {
            provider = new OAuthProvider('microsoft.com');
        } else {
            return;
        }

        try {
            await signInWithPopup(auth, provider);
            onAuthSuccess();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="flex flex-col items-center justify-center min-h-screen px-4 py-12">
            <div className="w-full max-w-md bg-white dark:bg-gray-800 shadow-2xl rounded-3xl p-8 space-y-6 text-gray-800 dark:text-white">
                <h2 className="text-3xl font-bold text-center">
                    Sign in to get started
                </h2>
                {error && <p className="text-red-500 text-sm text-center">{error}</p>}
                <div className="space-y-4">
                    <button
                        onClick={() => handleSocialSignIn('google')}
                        className="google-btn w-full flex items-center justify-center py-3 px-4 rounded-md shadow-sm text-lg font-medium text-white transition-colors"
                    >
                        <svg className="social-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
                            <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.773-6.084 8.013-11.303 8.013-6.66 0-12.06-5.388-12.06-12s5.4-12 12.06-12c3.24 0 6.221 1.349 8.441 3.53l6.55-6.55C34.025 4.846 29.049 2 24 2 11.83 2 2 11.83 2 24s9.83 22 22 22c11.025 0 20.316-8.006 22-18.013V24h-2.389z"></path>
                            <path fill="#FF3D00" d="M6.306 14.691L2.836 11.166C3.904 8.877 5.642 6.8 7.68 5.176l3.527 3.493c-2.029 2.072-3.418 4.764-4.901 7.022z"></path>
                            <path fill="#4CAF50" d="M14.691 41.691l-3.527-3.493c-2.029-2.072-3.418-4.764-4.901-7.022l-3.47 3.525C3.904 39.123 5.642 41.2 7.68 42.824z"></path>
                            <path fill="#1976D2" d="M43.611 20.083H24v8h11.303c-1.649 4.773-6.084 8.013-11.303 8.013-6.66 0-12.06-5.388-12.06-12s5.4-12 12.06-12c3.24 0 6.221 1.349 8.441 3.53l6.55-6.55C34.025 4.846 29.049 2 24 2 11.83 2 2 11.83 2 24s9.83 22 22 22c11.025 0 20.316-8.006 22-18.013V24h-2.389z"></path>
                        </svg>
                        Sign in with Google
                    </button>
                    <button
                        onClick={() => handleSocialSignIn('microsoft')}
                        className="microsoft-btn w-full flex items-center justify-center py-3 px-4 rounded-md shadow-sm text-lg font-medium text-white transition-colors"
                    >
                        <svg className="social-icon" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg">
                            <rect width="108" height="108" fill="#F25022"/>
                            <rect x="132" width="108" height="108" fill="#7FBA00"/>
                            <rect y="132" width="108" height="108" fill="#00A4EF"/>
                            <rect x="132" y="132" width="108" height="108" fill="#FFB900"/>
                        </svg>
                        Sign in with Microsoft
                    </button>
                </div>
            </div>
        </div>
    );
};

// Settings Component
const Settings = ({ user, setCurrentView }) => {
    const [grade, setGrade] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');

    useEffect(() => {
        if (user) {
            const userRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'settings');
            const getSettings = async () => {
                const docSnap = await getDoc(userRef);
                if (docSnap.exists()) {
                    setGrade(docSnap.data().grade || '');
                }
            };
            getSettings();
        }
    }, [user]);

    const handleSaveSettings = async () => {
        if (user) {
            setLoading(true);
            setMessage('');
            try {
                const userRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'settings');
                await setDoc(userRef, { grade }, { merge: true });
                setMessage('Settings saved successfully!');
            } catch (e) {
                setMessage('Failed to save settings.');
                console.error(e);
            } finally {
                setLoading(false);
            }
        }
    };

    const handleThemeToggle = () => {
        if (document.body.classList.contains('dark')) {
            document.body.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        } else {
            document.body.classList.add('dark');
            localStorage.setItem('theme', 'dark');
        }
    };

    return (
        <div className="p-8 lg:p-12 space-y-8 bg-white dark:bg-gray-800 rounded-3xl shadow-2xl">
            <h2 className="text-3xl font-bold text-gray-800 dark:text-white">Account Settings</h2>
            <div className="space-y-4">
                <div>
                    <label htmlFor="grade-input" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Grade Level</label>
                    <input
                        id="grade-input"
                        type="text"
                        value={grade}
                        onChange={(e) => setGrade(e.target.value)}
                        placeholder="e.g., 8th Grade"
                        className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-700 dark:focus:border-blue-500 focus:ring-blue-700 dark:focus:ring-blue-500 p-3 border dark:bg-gray-700 dark:text-white"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Theme</label>
                    <button
                        onClick={handleThemeToggle}
                        className="mt-2 py-2 px-4 rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
                    >
                        Toggle Light/Dark Mode
                    </button>
                </div>
            </div>
            <button
                onClick={handleSaveSettings}
                className="w-full py-3 px-4 rounded-md shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
                disabled={loading}
            >
                {loading ? 'Saving...' : 'Save Settings'}
            </button>
            {message && <p className="text-center text-sm text-green-600 dark:text-green-400">{message}</p>}
        </div>
    );
};

// Dashboard Component to view saved worksheets
const Dashboard = ({ user, setCurrentView }) => {
    const [worksheets, setWorksheets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedWorksheet, setSelectedWorksheet] = useState(null);
    const [showAnswerKey, setShowAnswerKey] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!user) return;

        const worksheetsRef = collection(db, 'artifacts', appId, 'users', user.uid, 'worksheets');
        const q = query(worksheetsRef);

        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const fetchedWorksheets = [];
            querySnapshot.forEach((doc) => {
                fetchedWorksheets.push({ id: doc.id, ...doc.data() });
            });
            // Sort by timestamp in descending order
            fetchedWorksheets.sort((a, b) => b.timestamp.toMillis() - a.timestamp.toMillis());
            setWorksheets(fetchedWorksheets);
            setLoading(false);
        }, (err) => {
            console.error("Failed to fetch worksheets: ", err);
            setError("Failed to load worksheets. Please try again.");
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user]);

    const handleViewWorksheet = (worksheet) => {
        setSelectedWorksheet(worksheet);
        setShowAnswerKey(false);
    };

    const toggleAnswerKey = () => {
        setShowAnswerKey(!showAnswerKey);
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-full min-h-screen">
                <div className="loading-animation w-12 h-12 border-4 border-gray-300 dark:border-gray-600 rounded-full"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center text-red-500 font-medium">{error}</div>
        );
    }

    if (selectedWorksheet) {
        return (
            <div className="space-y-4">
                <button
                    onClick={() => setSelectedWorksheet(null)}
                    className="py-2 px-4 rounded-md shadow-sm text-sm font-medium text-blue-600 dark:text-blue-400 bg-white dark:bg-gray-700 border-2 border-blue-600 dark:border-blue-400 hover:bg-blue-50 dark:hover:bg-gray-600 transition-colors"
                >
                    &larr; Back to Dashboard
                </button>
                <div className="bg-gray-50 dark:bg-gray-700 p-6 rounded-lg shadow-inner">
                    <h3 className="text-2xl font-bold text-gray-700 dark:text-white mb-4">
                        {selectedWorksheet.title || 'Worksheet'}
                    </h3>
                    <div className="worksheet-content text-gray-700 dark:text-gray-300 leading-relaxed space-y-4">
                        {showAnswerKey ? renderMarkdown(selectedWorksheet.answerKey) : renderMarkdown(selectedWorksheet.questions)}
                    </div>
                </div>
                <button
                    onClick={toggleAnswerKey}
                    className="w-full py-3 px-4 rounded-md shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
                >
                    {showAnswerKey ? 'Show Worksheet' : 'Show Answer Key'}
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <h2 className="text-3xl font-bold text-gray-800 dark:text-white">My Worksheets</h2>
            {worksheets.length === 0 ? (
                <p className="text-center text-gray-600 dark:text-gray-400">You have not saved any worksheets yet. Go to the generator to create one!</p>
            ) : (
                <ul className="space-y-4">
                    {worksheets.map(ws => (
                        <li key={ws.id} className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg shadow-sm flex justify-between items-center">
                            <div>
                                <h4 className="font-semibold text-gray-800 dark:text-white">{ws.title || 'Untitled Worksheet'}</h4>
                                <p className="text-sm text-gray-500 dark:text-gray-400">{new Date(ws.timestamp.toDate()).toLocaleString()}</p>
                            </div>
                            <button
                                onClick={() => handleViewWorksheet(ws)}
                                className="py-2 px-4 rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
                            >
                                View
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

// Generator Component (Main UI)
const Generator = ({ user, setCurrentView }) => {
    const [subject, setSubject] = useState('');
    const [grade, setGrade] = useState('');
    const [topic, setTopic] = useState('');
    const [board, setBoard] = useState('');
    const [worksheetCount, setWorksheetCount] = useState(1);
    const [generatedWorksheets, setGeneratedWorksheets] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loadingStatus, setLoadingStatus] = useState('');

    useEffect(() => {
        if (user) {
            const userRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'settings');
            const getSettings = async () => {
                const docSnap = await getDoc(userRef);
                if (docSnap.exists() && docSnap.data().grade) {
                    setGrade(docSnap.data().grade);
                }
            };
            getSettings();
        }
    }, [user]);

    const handleGenerate = async (e) => {
        e.preventDefault();

        if (!subject || !grade || !topic || !board) {
            showAlert('Input Error', 'Please fill in all the fields: Subject, Grade, Topic, and School Board.');
            return;
        }

        setLoading(true);
        setGeneratedWorksheets([]);

        const newWorksheets = [];
        let successfulGenerations = 0;

        for (let i = 0; i < worksheetCount; i++) {
            setLoadingStatus(`Generating worksheet ${i + 1} of ${worksheetCount}...`);

            const userPrompt = `
                Create a school worksheet for a student. The details are:
                - Subject: ${subject}
                - Grade: ${grade}
                - School Board: ${board}
                - Topic/Chapter: ${topic}

                The worksheet should be structured clearly with two main sections: "Worksheet" and "Answer Key".
                The "Worksheet" section should include:
                1. A title for the worksheet.
                2. A section of at least 5 multiple-choice questions.
                3. A section of at least 3 short-answer questions.
                The "Answer Key" section should be clearly labeled and contain the answers for all questions from the "Worksheet" section.

                The questions should be distinct from any previous worksheets and relevant to the topic and grade level, suitable for a school setting. Use proper Markdown formatting for readability. For mathematical notation, use standard symbols (e.g., 8/5 for fractions, x^2 for exponents). Do not include any conversational text, thought processes, or scratchpad notes in the final output. Provide only the polished worksheet content, structured exactly as requested.
            `;

            const payload = {
                contents: [{ parts: [{ text: userPrompt }] }]
            };
            const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

            let retryCount = 0;
            const maxRetries = 5;
            const delay = 1000;

            try {
                let response;
                do {
                    response = await fetch(apiUrl, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                    if (response.status === 429 && retryCount < maxRetries) {
                        const retryDelay = delay * Math.pow(2, retryCount);
                        retryCount++;
                        await new Promise(resolve => setTimeout(resolve, retryDelay));
                    } else if (!response.ok) {
                        throw new Error(`API call failed with status: ${response.status}`);
                    }
                } while (response.status === 429 && retryCount <= maxRetries);

                const result = await response.json();
                const text = result?.candidates?.[0]?.content?.parts?.[0]?.text;

                if (text) {
                    // Splitting the response into worksheet and answer key
                    const [questions, answerKey] = text.split('## Answer Key');
                    const titleMatch = questions.match(/^#\s(.+)/m);
                    const title = titleMatch ? titleMatch[1].trim() : `Worksheet on ${topic}`;

                    const worksheetData = {
                        title: title,
                        questions: questions.trim(),
                        answerKey: `## Answer Key${answerKey}`.trim(),
                        timestamp: new Date(),
                        subject,
                        grade,
                        topic,
                        board
                    };
                    newWorksheets.push(worksheetData);
                    successfulGenerations++;
                } else {
                    throw new Error('API response was empty or malformed.');
                }
            } catch (error) {
                console.error('Error:', error);
                showAlert('Generation Error', `Failed to generate worksheet ${i + 1}. Skipping to the next one.`);
            }
        }

        if (successfulGenerations > 0) {
            setGeneratedWorksheets(newWorksheets);
            // Save to Firestore
            for (const ws of newWorksheets) {
                try {
                    await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'worksheets'), ws);
                } catch (e) {
                    console.error("Failed to save worksheet to Firestore:", e);
                }
            }
        }
        setLoading(false);
    };

    const [selectedWorksheet, setSelectedWorksheet] = useState(null);
    const [showAnswerKey, setShowAnswerKey] = useState(false);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center space-y-4 pt-8">
                <div className="loading-animation w-12 h-12 border-4 border-gray-300 dark:border-gray-600 rounded-full"></div>
                <p className="text-gray-500 dark:text-gray-400 text-lg font-medium">{loadingStatus}</p>
            </div>
        );
    }

    if (generatedWorksheets.length > 0) {
        return (
            <div className="space-y-4">
                <div className="space-y-8">
                    {generatedWorksheets.map((ws, index) => (
                        <div key={index} className="worksheet-card bg-gray-50 dark:bg-gray-700 p-6 rounded-lg shadow-inner">
                            <h3 className="text-2xl font-bold text-gray-700 dark:text-white mb-4">Worksheet #{index + 1}</h3>
                            <div className="worksheet-content text-gray-700 dark:text-gray-300 leading-relaxed space-y-4">
                                {showAnswerKey ? renderMarkdown(ws.answerKey) : renderMarkdown(ws.questions)}
                            </div>
                        </div>
                    ))}
                </div>
                <button
                    onClick={() => setShowAnswerKey(!showAnswerKey)}
                    className="w-full py-3 px-4 rounded-md shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
                >
                    {showAnswerKey ? 'Show Worksheets' : 'Show Answer Keys'}
                </button>
            </div>
        );
    }

    return (
        <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
                <label htmlFor="subject" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Subject</label>
                <input type="text" id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g., Mathematics" className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-700 dark:focus:border-blue-500 focus:ring-blue-700 dark:focus:ring-blue-500 p-3 border dark:bg-gray-700 dark:text-white" />
            </div>
            <div>
                <label htmlFor="grade" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Grade Level</label>
                <input type="text" id="grade" value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="e.g., 8th Grade" className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-700 dark:focus:border-blue-500 focus:ring-blue-700 dark:focus:ring-blue-500 p-3 border dark:bg-gray-700 dark:text-white" />
            </div>
            <div>
                <label htmlFor="topic" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Topic / Chapter</label>
                <input type="text" id="topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g., Quadratic Equations" className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-700 dark:focus:border-blue-500 focus:ring-blue-700 dark:focus:ring-blue-500 p-3 border dark:bg-gray-700 dark:text-white" />
            </div>
            <div>
                <label htmlFor="board" className="block text-sm font-medium text-gray-700 dark:text-gray-300">School Board</label>
                <input type="text" id="board" value={board} onChange={(e) => setBoard(e.target.value)} placeholder="e.g., CBSE" className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-700 dark:focus:border-blue-500 focus:ring-blue-700 dark:focus:ring-blue-500 p-3 border dark:bg-gray-700 dark:text-white" />
            </div>
            <div className="md:col-span-2">
                <label htmlFor="worksheetCount" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Number of Worksheets to Generate</label>
                <input type="number" id="worksheetCount" value={worksheetCount} onChange={(e) => setWorksheetCount(Number(e.target.value))} min="1" max="5" className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-700 dark:focus:border-blue-500 focus:ring-blue-700 dark:focus:ring-blue-500 p-3 border dark:bg-gray-700 dark:text-white" />
            </div>
            <div className="md:col-span-2">
                <button type="submit" className="w-full flex justify-center py-3 px-4 rounded-md shadow-sm text-lg font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors">
                    Generate Worksheets
                </button>
            </div>
        </form>
    );
};


// Main App Component
const App = () => {
    const [user, setUser] = useState(null);
    const [authReady, setAuthReady] = useState(false);
    const [currentView, setCurrentView] = useState('generator');
    const [theme, setTheme] = useState('light');

    useEffect(() => {
        // Set theme from local storage
        const savedTheme = localStorage.getItem('theme') || 'light';
        setTheme(savedTheme);
        document.body.className = savedTheme === 'dark' ? 'dark' : '';

        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            if (currentUser) {
                setUser(currentUser);
            } else {
                // If no user, sign in anonymously to interact with Firestore
                if (initialAuthToken) {
                    try {
                        await signInWithCustomToken(auth, initialAuthToken);
                    } catch (e) {
                        console.error("Failed to sign in with custom token:", e);
                        await signInAnonymously(auth);
                    }
                } else {
                    await signInAnonymously(auth);
                }
            }
            setAuthReady(true);
        });
        return () => unsubscribe();
    }, []);

    const handleSignOut = async () => {
        try {
            await signOut(auth);
            setUser(null);
            setCurrentView('generator');
        } catch (e) {
            console.error("Failed to sign out:", e);
        }
    };

    const renderView = () => {
        if (!authReady) {
            return (
                <div className="flex justify-center items-center h-screen">
                    <div className="loading-animation w-12 h-12 border-4 border-gray-300 dark:border-gray-600 rounded-full"></div>
                </div>
            );
        }

        if (user && user.isAnonymous) {
            return <Auth onAuthSuccess={() => {}} />;
        }

        switch (currentView) {
            case 'dashboard':
                return <Dashboard user={user} setCurrentView={setCurrentView} />;
            case 'settings':
                return <Settings user={user} setCurrentView={setCurrentView} />;
            default:
                return <Generator user={user} setCurrentView={setCurrentView} />;
        }
    };

    return (
        <div className={`bg-gray-200 dark:bg-gray-900 flex items-center justify-center min-h-screen p-4`}>
            <style>{tailwind}</style>
            <div className="container mx-auto bg-white dark:bg-gray-800 shadow-2xl rounded-3xl p-8 lg:p-12 space-y-8">
                <div className="flex justify-between items-center flex-wrap">
                    <h1 className="text-4xl lg:text-5xl font-bold text-center text-gray-800 dark:text-white flex-grow">
                        AI Worksheet Generator
                    </h1>
                    {user && !user.isAnonymous && (
                        <div className="flex items-center space-x-2 mt-4 lg:mt-0">
                             <span className="text-sm text-gray-600 dark:text-gray-400">User: {user.uid}</span>
                             <button
                                 onClick={handleSignOut}
                                 className="py-2 px-4 rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700 transition-colors"
                             >
                                 Logout
                             </button>
                         </div>
                    )}
                </div>

                {user && !user.isAnonymous ? (
                    <nav className="flex space-x-4 justify-center">
                        <button onClick={() => setCurrentView('generator')} className={`py-2 px-4 rounded-md font-medium transition-colors ${currentView === 'generator' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-white hover:bg-gray-300 dark:hover:bg-gray-600'}`}>
                            Generator
                        </button>
                        <button onClick={() => setCurrentView('dashboard')} className={`py-2 px-4 rounded-md font-medium transition-colors ${currentView === 'dashboard' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-white hover:bg-gray-300 dark:hover:bg-gray-600'}`}>
                            My Worksheets
                        </button>
                        <button onClick={() => setCurrentView('settings')} className={`py-2 px-4 rounded-md font-medium transition-colors ${currentView === 'settings' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-white hover:bg-gray-300 dark:hover:bg-gray-600'}`}>
                            Settings
                        </button>
                    </nav>
                ) : null}

                <div className="p-8">
                    {renderView()}
                </div>
            </div>
            <Modal />
        </div>
    );
};

export default App;
