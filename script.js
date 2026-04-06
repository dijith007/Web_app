document.addEventListener('DOMContentLoaded', () => {
    const setupForm = document.getElementById('setup-form');
    const setupPage = document.getElementById('setup-page');
    const interviewPage = document.getElementById('interview-page');
    const resultsPage = document.getElementById('results-page');
    const questionText = document.getElementById('question-text');
    const answerText = document.getElementById('answer-text');
    const speakBtn = document.getElementById('speak-btn');
    const transcription = document.getElementById('transcription');
    const nextBtn = document.getElementById('next-btn');
    const followupBlock = document.getElementById('followup-block');
    const followupText = document.getElementById('followup-text');
    const questionIndex = document.getElementById('question-index');
    const questionCount = document.getElementById('question-count');
    const scoreValue = document.getElementById('score-value');
    const strengthsList = document.getElementById('strengths-list');
    const weaknessesList = document.getElementById('weaknesses-list');
    const guidanceText = document.getElementById('guidance-text');
    const restartBtn = document.getElementById('restart-btn');
    const resumeFileInput = document.getElementById('resume-file');
    const resumeFileNameEl = document.getElementById('resume-file-name');
    const questionStatus = document.getElementById('question-status');
    const listeningIndicator = document.getElementById('listening-indicator');
    const answerPanel = document.getElementById('answer-panel');
    const finishBtn = document.getElementById('finish-btn');
    const continueBlock = document.getElementById('continue-block');
    const continueYesBtn = document.getElementById('continue-yes');
    const continueNoBtn = document.getElementById('continue-no');
    const roleInput = document.getElementById('role');
    const jdInput = document.getElementById('jd');
    const companyInput = document.getElementById('company');
    const roleSuggestions = document.getElementById('role-suggestions');
    const companySuggestions = document.getElementById('company-suggestions');

    let questions = [];
    let currentIndex = 0;
    let step = 'main';
    let answers = [];
    let recognition;
    let isListening = false;
    let currentRole = '';
    let fullTranscript = '';
    let resumeContent = '';
    let silenceTimeout = null;
    const usedQuestions = new Set();

    loadSetupCache();
    initSpeechRecognition();

    resumeFileInput.addEventListener('change', handleResumeUpload);
    setupForm.addEventListener('submit', handleSetupSubmit);
    nextBtn.addEventListener('click', handleAnswerSubmit);
    finishBtn.addEventListener('click', handleFinishInterview);
    restartBtn.addEventListener('click', resetApp);
    continueYesBtn.addEventListener('click', handleContinueYes);
    continueNoBtn.addEventListener('click', handleContinueNo);
    roleInput.addEventListener('input', saveSetupCache);
    companyInput.addEventListener('input', saveSetupCache);
    jdInput.addEventListener('input', saveSetupCache);
    speakBtn.addEventListener('click', () => {
        if (!recognition) {
            alert('Speech recognition is not supported in this browser.');
            return;
        }

        if (!isListening) {
            isListening = true;
            fullTranscript = '';
            answerText.value = '';
            transcription.textContent = '';
            speakBtn.textContent = 'Stop listening';
            updateListeningUI();
        } else {
            isListening = false;
            speakBtn.textContent = 'Speak answer';
            updateListeningUI();
        }
    });

    function updateListeningUI() {
        if (isListening) {
            listeningIndicator.classList.remove('hidden');
            speakBtn.textContent = 'Stop listening';
        } else {
            listeningIndicator.classList.add('hidden');
            if (speakBtn) speakBtn.textContent = 'Speak answer';
        }
    }

    function saveSetupCache() {
        const role = roleInput.value.trim();
        const company = companyInput.value.trim();
        const jd = jdInput.value.trim();

        if (role) {
            let roles = JSON.parse(localStorage.getItem('interviewRoles') || '[]');
            if (!roles.includes(role)) {
                roles.push(role);
                localStorage.setItem('interviewRoles', JSON.stringify(roles));
                updateRoleSuggestions();
            }
        }

        if (company) {
            let companies = JSON.parse(localStorage.getItem('interviewCompanies') || '[]');
            if (!companies.includes(company)) {
                companies.push(company);
                localStorage.setItem('interviewCompanies', JSON.stringify(companies));
                updateCompanySuggestions();
            }
        }

        localStorage.setItem('interviewJD', jd);
    }

    function loadSetupCache() {
        updateRoleSuggestions();
        updateCompanySuggestions();
        const cachedJD = localStorage.getItem('interviewJD');
        if (cachedJD) jdInput.value = cachedJD;
    }

    function updateRoleSuggestions() {
        const roles = JSON.parse(localStorage.getItem('interviewRoles') || '[]');
        roleSuggestions.innerHTML = roles.map(role => `<option value="${role}">`).join('');
    }

    function updateCompanySuggestions() {
        const companies = JSON.parse(localStorage.getItem('interviewCompanies') || '[]');
        companySuggestions.innerHTML = companies.map(company => `<option value="${company}">`).join('');
    }

    function initSpeechRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            speakBtn.disabled = true;
            speakBtn.textContent = 'Speech unavailable';
            return;
        }

        recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.interimResults = true;
        recognition.continuous = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
            console.log('Speech recognition started');
        };

        recognition.onresult = (event) => {
            if (!interviewPage.classList.contains('hidden')) {
                let interimTranscript = '';
                let finalTranscript = '';

                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const transcript = event.results[i][0].transcript;
                    if (event.results[i].isFinal) {
                        finalTranscript += transcript + ' ';
                    } else {
                        interimTranscript += transcript;
                    }
                }

                if (finalTranscript) {
                    fullTranscript += finalTranscript;
                }

                const displayText = fullTranscript + interimTranscript;
                transcription.textContent = displayText.trim();
                answerText.value = displayText.trim();
            }
        };

        recognition.onend = () => {
            // Do not restart to avoid re-prompting for permission
        };

        recognition.onerror = (event) => {
            if (event.error === 'network' || event.error === 'no-speech') {
                return;
            }
            console.error('Speech error:', event.error);
        };
    }

    function handleAnswerAutoSubmit() {
        const answer = answerText.value.trim();
        if (!answer) return;

        const currentQuestion = questions[currentIndex];
        if (step === 'main') {
            answers.push({ question: currentQuestion.question, answer });
            if (currentQuestion.followUp) {
                step = 'followup';
                followupText.textContent = currentQuestion.followUp;
                followupBlock.classList.remove('hidden');
                answerText.value = '';
                transcription.textContent = '';
                questionText.textContent = currentQuestion.followUp;
                questionStatus.textContent = 'Follow-up question';
                return;
            }
            moveNextQuestion();
        } else {
            answers.push({ question: currentQuestion.followUp, answer });
            step = 'main';
            followupBlock.classList.add('hidden');
            moveNextQuestion();
        }
    }

    function handleResumeUpload(event) {
        const file = event.target.files[0];
        if (!file) {
            resumeContent = '';
            resumeFileNameEl.textContent = 'No file selected';
            return;
        }

        if (file.type === 'text/plain') {
            const reader = new FileReader();
            reader.onload = () => {
                resumeContent = reader.result.trim();
                resumeFileNameEl.textContent = file.name;
            };
            reader.readAsText(file);
        } else if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
            resumeContent = '';
            resumeFileNameEl.textContent = file.name;
        } else {
            alert('Please upload a .txt or .pdf resume file.');
            resumeFileInput.value = '';
            resumeContent = '';
            resumeFileNameEl.textContent = 'No file selected';
        }
    }

    function handleSetupSubmit(event) {
        event.preventDefault();
        const role = document.getElementById('role').value.trim();
        const company = document.getElementById('company').value.trim();
        const jd = document.getElementById('jd').value.trim();
        const resume = resumeContent;
        currentRole = role;

        if (!role || !company || !jd) {
            alert('Please provide the desired role, company name, and job description.');
            return;
        }

        saveSetupCache();
        questions = generateInterviewQuestions(role, company, jd, resume);
        currentIndex = 0;
        step = 'main';
        answers = [];

        setupPage.classList.add('hidden');
        resultsPage.classList.add('hidden');
        interviewPage.classList.remove('hidden');

        questionCount.textContent = questions.length;
        questionStatus.textContent = 'Core question';
        showCurrentQuestion();

        // Start recognition once for the session
        if (recognition && !isListening) {
            isListening = true;
            fullTranscript = '';
            answerText.value = '';
            transcription.textContent = '';
            updateListeningUI();
            recognition.start();
        }
    }

    function handleAnswerSubmit() {
        const answer = answerText.value.trim();
        if (!answer) {
            alert('Please provide an answer before continuing.');
            return;
        }

        if (isListening) {
            isListening = false;
            updateListeningUI();
        }

        const currentQuestion = questions[currentIndex];
        if (step === 'main') {
            answers.push({ question: currentQuestion.question, answer });
            if (currentQuestion.followUp) {
                step = 'followup';
                followupText.textContent = currentQuestion.followUp;
                followupBlock.classList.remove('hidden');
                answerText.value = '';
                transcription.textContent = '';
                fullTranscript = '';
                questionText.textContent = currentQuestion.followUp;
                questionStatus.textContent = 'Follow-up question';
                updateListeningUI();
                return;
            }
            moveNextQuestion();
        } else {
            answers.push({ question: currentQuestion.followUp, answer });
            step = 'main';
            followupBlock.classList.add('hidden');
            moveNextQuestion();
        }
    }

    function moveNextQuestion() {
        currentIndex += 1;
        fullTranscript = '';
        if (currentIndex >= questions.length) {
            showContinuePrompt();
            return;
        }
        answerText.value = '';
        transcription.textContent = '';
        showCurrentQuestion();
    }

    function showCurrentQuestion() {
        continueBlock.classList.add('hidden');
        toggleInterviewControls(true);
        const currentQuestion = questions[currentIndex];
        questionText.textContent = currentQuestion.question;
        questionIndex.textContent = currentIndex + 1;
        questionStatus.textContent = `Question ${currentIndex + 1} of ${questions.length}`;
        followupBlock.classList.add('hidden');
    }

    function showContinuePrompt() {
        continueBlock.classList.remove('hidden');
        toggleInterviewControls(false);
        questionText.textContent = 'Completed this round';
        questionStatus.textContent = 'More questions?';
        questionIndex.textContent = questions.length;
    }

    function toggleInterviewControls(show) {
        if (show) {
            answerPanel.classList.remove('hidden');
            speakBtn.disabled = false;
            nextBtn.disabled = false;
        } else {
            answerPanel.classList.add('hidden');
            speakBtn.disabled = true;
            nextBtn.disabled = true;
            if (isListening) {
                isListening = false;
                if (recognition) recognition.stop();
                updateListeningUI();
            }
        }
    }

    function handleContinueYes() {
        continueBlock.classList.add('hidden');
        const role = currentRole;
        const company = companyInput.value.trim();
        const jd = jdInput.value.trim();
        questions = generateInterviewQuestions(role, company, jd, resumeContent);
        currentIndex = 0;
        step = 'main';
        questionCount.textContent = questions.length;
        questionStatus.textContent = 'Core question';
        showCurrentQuestion();
    }

    function handleContinueNo() {
        continueBlock.classList.add('hidden');
        showResults();
    }

    function handleFinishInterview() {
        if (isListening) {
            isListening = false;
            recognition.stop();
            updateListeningUI();
        }
        showResults();
    }

    function showResults() {
        continueBlock.classList.add('hidden');
        interviewPage.classList.add('hidden');
        resultsPage.classList.remove('hidden');

        const evaluation = evaluateInterview(questions, answers);
        scoreValue.textContent = `${evaluation.score}%`;
        strengthsList.innerHTML = evaluation.strengths.map(item => `<li>${item}</li>`).join('') || '<li>Well structured responses</li>';
        weaknessesList.innerHTML = evaluation.weaknesses.map(item => `<li>${item}</li>`).join('') || '<li>More details needed for specific technical concepts</li>';
        guidanceText.textContent = evaluation.guidance;
    }

    function resetApp() {
        isListening = false;
        fullTranscript = '';
        resumeContent = '';
        usedQuestions.clear();
        setupForm.reset();
        resumeFileInput.value = '';
        resumeFileNameEl.textContent = 'No file selected';
        transcription.textContent = '';
        answerText.value = '';
        currentIndex = 0;
        questions = [];
        answers = [];
        step = 'main';
        if (recognition) recognition.stop();
        updateListeningUI();
        setupPage.classList.remove('hidden');
        interviewPage.classList.add('hidden');
        resultsPage.classList.add('hidden');
    }

    function generateInterviewQuestions(role, company, jd, resume) {
        const contextText = `${role} ${company} ${jd} ${resume}`.toLowerCase();
        const allQuestions = {
            behavioral: [
                'Tell me about a time you had to debug a complex issue in production. What was your approach?',
                'Describe a situation where you disagreed with a team member. How did you resolve it?',
                'Walk me through a project where you had to learn a new technology quickly.',
                'Tell me about a time you failed. What did you learn from it?',
                'Give an example of when you had to optimize code or a system. What was the impact?',
                'Describe your most challenging project and how you overcame obstacles.',
                'Tell me about a time you improved performance or efficiency. What metrics changed?',
                'How do you handle tight deadlines and competing priorities?',
                'Describe a time when you had to collaborate with cross-functional teams.'
            ],
            frontend: [
                'How would you implement a responsive image gallery with lazy loading?',
                'Explain the event loop in JavaScript and how it handles async operations.',
                'What are the performance implications of using multiple Redux stores versus one?',
                'How do you prevent memory leaks in React applications?',
                'Design a component system for a design system library.',
                'How would you implement infinite scroll in a large dataset efficiently?',
                'Explain the difference between client-side and server-side rendering and their tradeoffs.',
                'How would you approach migrating a legacy application to modern frameworks?',
                'How do you ensure accessibility in your frontend applications?',
                'Describe how you would implement a real-time chat feature in a web app.'
            ],
            backend: [
                'Design a system to handle millions of read-heavy requests per second.',
                'How would you implement distributed caching in a microservices architecture?',
                'Explain how you would design a notification system at scale.',
                'How do you handle database connection pooling in a high-traffic application?',
                'Design a rate limiting system for an API serving millions of users.',
                'How would you approach database migration with zero downtime?',
                'Describe your approach to implementing idempotent API endpoints.',
                'How would you design a real-time analytics pipeline?',
                'How do you ensure data consistency in a distributed system?',
                'Explain your strategy for handling database schema changes in production.'
            ],
            data: [
                'Design a machine learning pipeline for recommendation systems.',
                'How would you detect and handle outliers in a large dataset?',
                'Explain how you would approach class imbalance in classification problems.',
                'How do you validate that your model is generalizing well?',
                'Design a feature engineering approach for time-series data.',
                'How would you approach A/B testing for a product feature?',
                'Describe your approach to scaling a machine learning model for production.',
                'How would you handle missing data in a real-world dataset?',
                'How do you choose between different machine learning algorithms for a problem?',
                'Explain how you would implement data privacy measures in your models.'
            ],
            devops: [
                'Design a CI/CD pipeline for a microservices architecture.',
                'How would you approach monitoring and alerting for critical systems?',
                'Explain your strategy for database backup and disaster recovery.',
                'How do you handle secrets management in containerized applications?',
                'Design an infrastructure setup for a startup expecting 10x growth.',
                'How would you implement blue-green deployments?',
                'Describe your approach to log aggregation and analysis at scale.',
                'How would you optimize cloud infrastructure costs?',
                'How do you ensure security in your DevOps pipelines?',
                'Explain your approach to incident response and post-mortem analysis.'
            ],
            product: [
                'How would you design a user onboarding flow for a new product?',
                'Estimate the number of gas stations in the US.',
                'How would you prioritize features for a product roadmap?',
                'Design a notification system for a social media app.',
                'How do you measure product success?',
                'Explain how you would conduct user research for a new feature.',
                'How would you handle a product launch with potential scalability issues?',
                'Design an A/B testing framework for product decisions.',
                'How do you balance user needs with business goals?',
                'Describe your approach to product analytics and metrics.'
            ]
        };

        const selectQuestions = () => {
            let selected = [];
            const addBehavioral = () => {
                let behavioral = allQuestions.behavioral.filter(q => !usedQuestions.has(q));
                if (behavioral.length === 0) {
                    behavioral = allQuestions.behavioral.slice();
                }
                const q = behavioral[Math.floor(Math.random() * behavioral.length)];
                usedQuestions.add(q);
                return q;
            };

            const addTechnical = (bank) => {
                let bankQuestions = allQuestions[bank].filter(q => !usedQuestions.has(q));
                if (bankQuestions.length === 0) {
                    bankQuestions = allQuestions[bank].slice();
                }
                const q = bankQuestions[Math.floor(Math.random() * bankQuestions.length)];
                usedQuestions.add(q);
                return q;
            };

            selected.push(addBehavioral());
            
            if (contextText.includes('frontend') || contextText.includes('react') || contextText.includes('vue') || contextText.includes('angular')) {
                selected.push(addTechnical('frontend'));
                selected.push(addTechnical('frontend'));
            } else if (contextText.includes('backend') || contextText.includes('java') || contextText.includes('python') || contextText.includes('golang')) {
                selected.push(addTechnical('backend'));
                selected.push(addTechnical('backend'));
            } else if (contextText.includes('data') || contextText.includes('ml') || contextText.includes('machine learning')) {
                selected.push(addTechnical('data'));
                selected.push(addTechnical('data'));
            } else if (contextText.includes('devops') || contextText.includes('aws') || contextText.includes('kubernetes')) {
                selected.push(addTechnical('devops'));
                selected.push(addTechnical('devops'));
            } else {
                selected.push(addTechnical('backend'));
                selected.push(addTechnical('frontend'));
            }
            
            selected.push(addBehavioral());
            
            // Add product-based questions for all interviews
            selected.push(addTechnical('product'));
            
            return selected.filter(q => q !== null);
        };

        const selectedQuestions = selectQuestions();
        return selectedQuestions.slice(0, 5).map(question => {
            const followUp = generateFollowUp(question, contextText);
            return { question, followUp };
        });
    }

    function generateFollowUp(question, context) {
        const q = question.toLowerCase();
        if (q.includes('api') || q.includes('design')) {
            return 'What tradeoffs did you consider in your design?';
        }
        if (q.includes('react') || q.includes('component')) {
            return 'How would you test this approach?';
        }
        if (q.includes('database') || q.includes('query')) {
            return 'How would you handle edge cases or improve this further?';
        }
        if (q.includes('failed') || q.includes('disagreed')) {
            return 'What would you do differently if faced with a similar situation again?';
        }
        if (q.includes('performance') || q.includes('optimization') || q.includes('scale')) {
            return 'What metrics did you use to measure success?';
        }
        if (q.includes('security') || q.includes('production')) {
            return 'How would you monitor this in production?';
        }
        return 'Can you provide a concrete example from your experience?';
    }

    function evaluateInterview(questionObjects, responses) {
        const keywordBuckets = [
            { keys: ['api', 'rest', 'endpoint', 'http', 'request', 'response', 'cache', 'rate limiting', 'authentication', 'authorization', 'token', 'jwt', 'service'], label: 'API design' },
            { keys: ['scale', 'scaling', 'performance', 'latency', 'throughput', 'availability', 'reliability', 'load', 'high traffic'], label: 'Scalability' },
            { keys: ['database', 'sql', 'nosql', 'index', 'query', 'schema', 'transaction', 'shard', 'cache'], label: 'Data storage' },
            { keys: ['security', 'secure', 'auth', 'encryption', 'token', 'permission', 'access'], label: 'Security' },
            { keys: ['design', 'architecture', 'tradeoff', 'strategy', 'component', 'system', 'integration'], label: 'System design' },
            { keys: ['performance', 'optimize', 'optimize', 'efficiency', 'memory', 'latency', 'development'], label: 'Optimization' },
            { keys: ['testing', 'qa', 'debug', 'monitor', 'logging', 'production', 'deploy', 'release'], label: 'Reliability' }
        ];

        let totalScore = 0;
        const strengths = [];
        const weaknesses = [];
        const missedTopics = new Set();

        responses.forEach(({ question, answer }) => {
            const lowerAnswer = answer.toLowerCase();
            const lowerQuestion = question.toLowerCase();
            let expectedKeywords = [];

            keywordBuckets.forEach(bucket => {
                if (bucket.keys.some(key => lowerQuestion.includes(key))) {
                    expectedKeywords = expectedKeywords.concat(bucket.keys);
                }
            });

            if (!expectedKeywords.length) {
                expectedKeywords = lowerQuestion
                    .split(/[^a-z0-9]+/)
                    .filter(word => word.length > 4)
                    .filter((word, index, self) => self.indexOf(word) === index)
                    .slice(0, 5);
            }

            const findings = expectedKeywords.filter(keyword => lowerAnswer.includes(keyword));
            const matchScore = findings.length / expectedKeywords.length; // Stricter: full match required
            const lengthScore = Math.min(1, answer.length / 200); // Higher length requirement
            let questionScore = Math.round((matchScore * 0.7 + lengthScore * 0.3) * 100);
            if (questionScore < 30) questionScore = Math.max(10, questionScore); // Minimum score

            totalScore += questionScore;

            if (questionScore >= 70) {
                strengths.push(`Strong response for: ${question}`);
            } else {
                weaknesses.push(`Needs more depth on: ${question}`);
            }

            if (!findings.length) {
                expectedKeywords.slice(0, 3).forEach(keyword => missedTopics.add(keyword));
            }
        });

        const score = Math.round(totalScore / Math.max(1, responses.length));
        const guidance = missedTopics.size
            ? `Review the following topics: ${Array.from(missedTopics).slice(0, 5).join(', ')}. Practice clear structure and concrete examples.`
            : 'Great work — continue refining answers with strong examples and clear reasoning.';

        return { score, strengths, weaknesses, guidance };
    }
});