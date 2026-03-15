'use client';

import { useState, useCallback } from 'react';
import { resumeAPI, aiAPI, uploadAPI, paymentAPI, exportAPI } from '@/lib/api';

const STAGES = ['input', 'suggestions', 'editing', 'payment', 'finalizing', 'results', 'download'];
const STAGE_LABELS = {
    input: '📝 Input Resume',
    suggestions: '🤖 AI Suggestions',
    editing: '✏️ Edit & Refine',
    payment: '💳 Payment',
    finalizing: '⚡ Generating...',
    results: '✅ ATS Verified',
    download: '📥 Download',
};

export default function BuilderPage() {
    const [stage, setStage] = useState('input');
    const [inputMode, setInputMode] = useState(null); // 'upload' or 'manual'
    const [resumeId, setResumeId] = useState(null);
    const [userId] = useState(() => 'user_' + Math.random().toString(36).substr(2, 9));
    const [jobDescription, setJobDescription] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Form data
    const [formData, setFormData] = useState({
        personal_info: { name: '', email: '', phone: '', linkedin: '', github: '', location: '', summary: '' },
        education: [{ degree: '', university: '', year: '', gpa: '', details: '' }],
        experience: [{ company: '', role: '', start_date: '', end_date: '', bullets: [''] }],
        skills: [{ category: '', items: [''] }],
        projects: [{ name: '', description: '', tech_stack: [''], link: '' }],
        extra_info: [{ label: '', content: '' }],
    });

    // AI results
    const [suggestions, setSuggestions] = useState(null);
    const [editCount, setEditCount] = useState(0);
    const [finalResult, setFinalResult] = useState(null);

    // ─── Handlers ───

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setLoading(true);
        setError('');
        try {
            const parsed = await uploadAPI.parse(file);
            setFormData({
                personal_info: parsed.personal_info || formData.personal_info,
                education: parsed.education?.length ? parsed.education : formData.education,
                experience: parsed.experience?.length ? parsed.experience : formData.experience,
                skills: parsed.skills?.length ? parsed.skills : formData.skills,
                projects: parsed.projects?.length ? parsed.projects : formData.projects,
                extra_info: parsed.extra_info?.length ? parsed.extra_info : formData.extra_info,
            });
            setInputMode('manual'); // Show the form with parsed data for editing
        } catch (err) {
            setError(err.message);
        }
        setLoading(false);
    };

    const handleSubmitResume = async () => {
        setLoading(true);
        setError('');
        try {
            // Create resume
            const resume = await resumeAPI.create({
                title: formData.personal_info.name + "'s Resume",
                ...formData,
            });
            setResumeId(resume.id);

            // Get AI suggestions
            const result = await aiAPI.suggest(resume.id, jobDescription);
            setSuggestions(result.suggestions);
            setEditCount(result.edit_count);
            setStage('suggestions');
        } catch (err) {
            setError(err.message);
        }
        setLoading(false);
    };

    const handleRefine = async (userEdits) => {
        if (!resumeId) return;
        setLoading(true);
        setError('');
        try {
            const result = await aiAPI.refine(resumeId, userEdits, jobDescription);
            setSuggestions(result.refined_content?.suggestions_for_next_round || {});
            setEditCount(result.edit_count);

            // Update form data with refined content
            if (result.refined_content) {
                setFormData(prev => ({
                    ...prev,
                    personal_info: result.refined_content.personal_info || prev.personal_info,
                    education: result.refined_content.education || prev.education,
                    experience: result.refined_content.experience || prev.experience,
                    skills: result.refined_content.skills || prev.skills,
                    projects: result.refined_content.projects || prev.projects,
                    extra_info: result.refined_content.extra_info || prev.extra_info,
                }));
            }
            setStage('editing');
        } catch (err) {
            setError(err.message);
        }
        setLoading(false);
    };

    const handlePayment = async () => {
        setLoading(true);
        setError('');
        try {
            const order = await paymentAPI.createOrder(resumeId, userId);

            const options = {
                key: order.razorpay_key_id,
                amount: order.amount,
                currency: order.currency,
                name: 'ResumeAI',
                description: 'ATS Resume Generation',
                order_id: order.order_id,
                handler: async function (response) {
                    try {
                        await paymentAPI.verify(
                            response.razorpay_order_id,
                            response.razorpay_payment_id,
                            response.razorpay_signature
                        );
                        setStage('finalizing');
                        handleFinalize();
                    } catch (err) {
                        setError('Payment verification failed: ' + err.message);
                    }
                },
                prefill: {
                    name: formData.personal_info.name,
                    email: formData.personal_info.email,
                },
                theme: { color: '#6c5ce7' },
            };

            const rzp = new window.Razorpay(options);
            rzp.open();
        } catch (err) {
            setError(err.message);
        }
        setLoading(false);
    };

    const handleFinalize = async () => {
        setLoading(true);
        setError('');
        try {
            const result = await aiAPI.finalize(resumeId, jobDescription);
            setFinalResult(result);
            setStage('results');
        } catch (err) {
            setError(err.message);
        }
        setLoading(false);
    };

    const handleDownload = async (format) => {
        try {
            await exportAPI.download(resumeId, format);
        } catch (err) {
            setError(err.message);
        }
    };

    const applySuggestions = () => {
        if (!suggestions) {
            setStage('editing');
            return;
        }
        
        setFormData(prev => {
            const newData = JSON.parse(JSON.stringify(prev)); // Deep clone
            
            // 1. Personal Info Summary
            if (suggestions.personal_info?.summary?.suggested) {
                newData.personal_info.summary = suggestions.personal_info.summary.suggested;
            }
            
            // 2. Experience
            if (Array.isArray(suggestions.experience)) {
                // Map suggestions to existing experience items
                newData.experience = suggestions.experience.map((sExp, i) => {
                    const originalExp = prev.experience[i] || { company: '', role: '', start_date: '', end_date: '', bullets: [] };
                    let mergedBullets = [];
                    
                    // Merge existing bullets with improvements
                    if (Array.isArray(sExp.bullets)) {
                        mergedBullets = sExp.bullets.map(b => b.suggested || b.original);
                    } else if (Array.isArray(originalExp.bullets)) {
                        mergedBullets = [...originalExp.bullets];
                    }
                    
                    // Add new bullets if any
                    if (Array.isArray(sExp.new_bullets)) {
                        const newOnes = sExp.new_bullets.map(nb => nb.suggested).filter(Boolean);
                        mergedBullets = [...mergedBullets, ...newOnes];
                    }
                    
                    return {
                        ...originalExp,
                        company: sExp.company || originalExp.company,
                        role: sExp.role || originalExp.role,
                        bullets: mergedBullets
                    };
                });
            }
            
            // 3. Skills
            if (Array.isArray(suggestions.skills) && suggestions.skills.length > 0) {
                const newItems = suggestions.skills.map(s => typeof s === 'string' ? s : (s.suggested || s.name)).filter(Boolean);
                if (newData.skills.length > 0) {
                    newData.skills[0].items = newItems;
                } else {
                    newData.skills = [{ category: 'Core Competencies', items: newItems }];
                }
            }
            
            return newData;
        });
        
        setStage('editing');
    };

    // ─── Update helpers ───
    const updatePersonalInfo = (field, value) => {
        setFormData(prev => ({
            ...prev,
            personal_info: { ...prev.personal_info, [field]: value }
        }));
    };

    const addArrayItem = (section, template) => {
        setFormData(prev => ({
            ...prev,
            [section]: [...prev[section], template]
        }));
    };

    const removeArrayItem = (section, index) => {
        setFormData(prev => ({
            ...prev,
            [section]: prev[section].filter((_, i) => i !== index)
        }));
    };

    const updateArrayItem = (section, index, field, value) => {
        setFormData(prev => ({
            ...prev,
            [section]: prev[section].map((item, i) => i === index ? { ...item, [field]: value } : item)
        }));
    };

    // ─── Render ───
    const stageIndex = STAGES.indexOf(stage);

    return (
        <div className="container" style={{ padding: '40px 24px', maxWidth: 900, margin: '0 auto' }}>
            {/* Progress bar */}
            <div className="progress-bar" style={{ marginBottom: 8 }}>
                {STAGES.map((s, i) => (
                    <div
                        key={s}
                        className={`progress-step ${i < stageIndex ? 'completed' : ''} ${i === stageIndex ? 'active' : ''}`}
                    />
                ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 32 }}>
                <span className="badge badge-success" style={{ fontSize: 14, padding: '6px 16px' }}>
                    {STAGE_LABELS[stage]}
                </span>
            </div>

            {error && (
                <div style={{
                    background: 'var(--error-bg)',
                    border: '1px solid rgba(239,68,68,0.3)',
                    borderRadius: 'var(--radius-md)',
                    padding: '12px 16px',
                    marginBottom: 24,
                    color: 'var(--error)',
                    fontSize: 14,
                }}>
                    ⚠️ {error}
                    <button onClick={() => setError('')} style={{ float: 'right', background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer' }}>✕</button>
                </div>
            )}

            {/* ═══ STAGE: INPUT ═══ */}
            {stage === 'input' && !inputMode && (
                <div className="animate-fadeInUp" style={{ textAlign: 'center' }}>
                    <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 8 }}>How would you like to start?</h2>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: 40 }}>Upload an existing resume or build from scratch</p>

                    <div className="grid-2" style={{ maxWidth: 600, margin: '0 auto', gap: 20 }}>
                        <div className="card" style={{ cursor: 'pointer', textAlign: 'center', padding: 32 }} onClick={() => document.getElementById('file-upload').click()}>
                            <div style={{ fontSize: 40, marginBottom: 12 }}>📄</div>
                            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Upload Resume</h3>
                            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>PDF or DOCX — we'll parse it automatically</p>
                            <input id="file-upload" type="file" accept=".pdf,.docx" onChange={handleFileUpload} style={{ display: 'none' }} />
                        </div>

                        <div className="card" style={{ cursor: 'pointer', textAlign: 'center', padding: 32 }} onClick={() => setInputMode('manual')}>
                            <div style={{ fontSize: 40, marginBottom: 12 }}>✏️</div>
                            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Fill Manually</h3>
                            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Enter your details step by step</p>
                        </div>
                    </div>

                    {loading && <p className="animate-pulse" style={{ marginTop: 24, color: 'var(--accent-primary)' }}>Parsing your resume...</p>}
                </div>
            )}

            {stage === 'input' && inputMode === 'manual' && (
                <div className="animate-fadeInUp">
                    <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 24 }}>📝 Your Resume Details</h2>

                    {/* Job Description — optional but important */}
                    <div className="card" style={{ marginBottom: 24, background: 'rgba(108,92,231,0.05)', borderColor: 'rgba(108,92,231,0.2)' }}>
                        <div className="input-group">
                            <label style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>🎯 Target Job Description (optional but recommended)</label>
                            <textarea
                                value={jobDescription}
                                onChange={e => setJobDescription(e.target.value)}
                                placeholder="Paste the job description here to optimize your resume for this specific role..."
                                style={{ minHeight: 80 }}
                            />
                        </div>
                    </div>

                    {/* Personal Info */}
                    <SectionCard title="👤 Personal Information">
                        <div className="grid-2">
                            <InputField label="Full Name" value={formData.personal_info.name} onChange={v => updatePersonalInfo('name', v)} />
                            <InputField label="Email" value={formData.personal_info.email} onChange={v => updatePersonalInfo('email', v)} />
                            <InputField label="Phone" value={formData.personal_info.phone} onChange={v => updatePersonalInfo('phone', v)} />
                            <InputField label="Location" value={formData.personal_info.location} onChange={v => updatePersonalInfo('location', v)} />
                            <InputField label="LinkedIn" value={formData.personal_info.linkedin} onChange={v => updatePersonalInfo('linkedin', v)} />
                            <InputField label="GitHub" value={formData.personal_info.github} onChange={v => updatePersonalInfo('github', v)} />
                        </div>
                        <div className="input-group" style={{ marginTop: 12 }}>
                            <label>Professional Summary</label>
                            <textarea value={formData.personal_info.summary} onChange={e => updatePersonalInfo('summary', e.target.value)} placeholder="Brief professional summary..." />
                        </div>
                    </SectionCard>

                    {/* Experience */}
                    <SectionCard title="💼 Experience" onAdd={() => addArrayItem('experience', { company: '', role: '', start_date: '', end_date: '', bullets: [''] })}>
                        {formData.experience.map((exp, i) => (
                            <div key={i} style={{ padding: 16, background: 'var(--bg-input)', borderRadius: 'var(--radius-sm)', marginBottom: 12, position: 'relative' }}>
                                {formData.experience.length > 1 && (
                                    <button onClick={() => removeArrayItem('experience', i)} style={{ position: 'absolute', top: 8, right: 8, background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', fontSize: 16 }}>✕</button>
                                )}
                                <div className="grid-2">
                                    <InputField label="Company" value={exp.company} onChange={v => updateArrayItem('experience', i, 'company', v)} />
                                    <InputField label="Role" value={exp.role} onChange={v => updateArrayItem('experience', i, 'role', v)} />
                                    <InputField label="Start Date" value={exp.start_date} onChange={v => updateArrayItem('experience', i, 'start_date', v)} placeholder="Jan 2023" />
                                    <InputField label="End Date" value={exp.end_date} onChange={v => updateArrayItem('experience', i, 'end_date', v)} placeholder="Present" />
                                </div>
                                <div style={{ marginTop: 12 }}>
                                    <label style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>Bullet Points</label>
                                    {exp.bullets.map((bullet, bi) => (
                                        <div key={bi} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                                            <input type="text" value={bullet} onChange={e => {
                                                const newBullets = [...exp.bullets];
                                                newBullets[bi] = e.target.value;
                                                updateArrayItem('experience', i, 'bullets', newBullets);
                                            }} placeholder="Describe your achievement..." style={{ flex: 1 }} />
                                            {exp.bullets.length > 1 && (
                                                <button onClick={() => {
                                                    const newBullets = exp.bullets.filter((_, j) => j !== bi);
                                                    updateArrayItem('experience', i, 'bullets', newBullets);
                                                }} className="btn btn-sm" style={{ color: 'var(--error)', background: 'none', border: 'none', padding: '4px 8px' }}>✕</button>
                                            )}
                                        </div>
                                    ))}
                                    <button onClick={() => {
                                        const newBullets = [...exp.bullets, ''];
                                        updateArrayItem('experience', i, 'bullets', newBullets);
                                    }} className="btn btn-sm btn-outline" style={{ marginTop: 4, fontSize: 12 }}>+ Add Bullet</button>
                                </div>
                            </div>
                        ))}
                    </SectionCard>

                    {/* Education */}
                    <SectionCard title="🎓 Education" onAdd={() => addArrayItem('education', { degree: '', university: '', year: '', gpa: '', details: '' })}>
                        {formData.education.map((edu, i) => (
                            <div key={i} style={{ padding: 16, background: 'var(--bg-input)', borderRadius: 'var(--radius-sm)', marginBottom: 12, position: 'relative' }}>
                                {formData.education.length > 1 && (
                                    <button onClick={() => removeArrayItem('education', i)} style={{ position: 'absolute', top: 8, right: 8, background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', fontSize: 16 }}>✕</button>
                                )}
                                <div className="grid-2">
                                    <InputField label="Degree" value={edu.degree} onChange={v => updateArrayItem('education', i, 'degree', v)} />
                                    <InputField label="University" value={edu.university} onChange={v => updateArrayItem('education', i, 'university', v)} />
                                    <InputField label="Year" value={edu.year} onChange={v => updateArrayItem('education', i, 'year', v)} placeholder="2024" />
                                    <InputField label="GPA" value={edu.gpa} onChange={v => updateArrayItem('education', i, 'gpa', v)} />
                                </div>
                            </div>
                        ))}
                    </SectionCard>

                    {/* Skills */}
                    <SectionCard title="🛠️ Skills" onAdd={() => addArrayItem('skills', { category: '', items: [''] })}>
                        {formData.skills.map((skill, i) => (
                            <div key={i} style={{ padding: 16, background: 'var(--bg-input)', borderRadius: 'var(--radius-sm)', marginBottom: 12, position: 'relative' }}>
                                {formData.skills.length > 1 && (
                                    <button onClick={() => removeArrayItem('skills', i)} style={{ position: 'absolute', top: 8, right: 8, background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', fontSize: 16 }}>✕</button>
                                )}
                                <InputField label="Category" value={skill.category} onChange={v => updateArrayItem('skills', i, 'category', v)} placeholder="e.g., Programming Languages" />
                                <div style={{ marginTop: 8 }}>
                                    <label style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>Skills (one per field)</label>
                                    {skill.items.map((item, si) => (
                                        <div key={si} style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                                            <input type="text" value={item} onChange={e => {
                                                const newItems = [...skill.items];
                                                newItems[si] = e.target.value;
                                                updateArrayItem('skills', i, 'items', newItems);
                                            }} placeholder="e.g., Python" style={{ flex: 1 }} />
                                        </div>
                                    ))}
                                    <button onClick={() => {
                                        const newItems = [...skill.items, ''];
                                        updateArrayItem('skills', i, 'items', newItems);
                                    }} className="btn btn-sm btn-outline" style={{ marginTop: 4, fontSize: 12 }}>+ Add Skill</button>
                                </div>
                            </div>
                        ))}
                    </SectionCard>

                    {/* Projects */}
                    <SectionCard title="🚀 Projects" onAdd={() => addArrayItem('projects', { name: '', description: '', tech_stack: [''], link: '' })}>
                        {formData.projects.map((proj, i) => (
                            <div key={i} style={{ padding: 16, background: 'var(--bg-input)', borderRadius: 'var(--radius-sm)', marginBottom: 12, position: 'relative' }}>
                                {formData.projects.length > 1 && (
                                    <button onClick={() => removeArrayItem('projects', i)} style={{ position: 'absolute', top: 8, right: 8, background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', fontSize: 16 }}>✕</button>
                                )}
                                <div className="grid-2">
                                    <InputField label="Project Name" value={proj.name} onChange={v => updateArrayItem('projects', i, 'name', v)} />
                                    <InputField label="Link" value={proj.link} onChange={v => updateArrayItem('projects', i, 'link', v)} placeholder="https://..." />
                                </div>
                                <div className="input-group" style={{ marginTop: 8 }}>
                                    <label>Description</label>
                                    <textarea value={proj.description} onChange={e => updateArrayItem('projects', i, 'description', e.target.value)} placeholder="Describe the project..." />
                                </div>
                            </div>
                        ))}
                    </SectionCard>

                    {/* Extra Info */}
                    <SectionCard title="➕ Additional Information" onAdd={() => addArrayItem('extra_info', { label: '', content: '' })}>
                        {formData.extra_info.map((item, i) => (
                            <div key={i} style={{ padding: 16, background: 'var(--bg-input)', borderRadius: 'var(--radius-sm)', marginBottom: 12, position: 'relative' }}>
                                {formData.extra_info.length > 1 && (
                                    <button onClick={() => removeArrayItem('extra_info', i)} style={{ position: 'absolute', top: 8, right: 8, background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', fontSize: 16 }}>✕</button>
                                )}
                                <InputField label="Section Label" value={item.label} onChange={v => updateArrayItem('extra_info', i, 'label', v)} placeholder="e.g., Certifications, Languages" />
                                <div className="input-group" style={{ marginTop: 8 }}>
                                    <label>Content</label>
                                    <textarea value={item.content} onChange={e => updateArrayItem('extra_info', i, 'content', e.target.value)} placeholder="Details..." />
                                </div>
                            </div>
                        ))}
                    </SectionCard>

                    <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 32 }}>
                        <button onClick={() => setInputMode(null)} className="btn btn-secondary">← Back</button>
                        <button onClick={handleSubmitResume} className="btn btn-primary btn-lg" disabled={loading || !formData.personal_info.name}>
                            {loading ? '🤖 AI is analyzing...' : 'Get AI Suggestions →'}
                        </button>
                    </div>
                </div>
            )}

            {/* ═══ STAGE: SUGGESTIONS ═══ */}
            {stage === 'suggestions' && suggestions && (
                <div className="animate-fadeInUp">
                    <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8 }}>🤖 AI Suggestions</h2>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>Review the improvements below. Green highlights indicate additions or better phrasing.</p>

                    <SuggestionsView suggestions={suggestions} />

                    <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 32 }}>
                        <button onClick={applySuggestions} className="btn btn-primary btn-lg">
                            Accept & Continue to Edit →
                        </button>
                    </div>
                </div>
            )}

            {/* ═══ STAGE: EDITING ═══ */}
            {stage === 'editing' && (
                <div className="animate-fadeInUp">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <h2 style={{ fontSize: 24, fontWeight: 800 }}>✏️ Refine & Perfect</h2>
                        <span className={`badge ${editCount >= 8 ? 'badge-warning' : 'badge-success'}`}>
                            Revision Cycle {editCount}/10
                        </span>
                    </div>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: 32 }}>
                        The AI has applied its suggestions. You can now tweak them or add your own details.
                        Click <strong>Refine Again</strong> to let AI polish your manual edits.
                    </p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                        {/* Personal Info */}
                        <SectionCard title="👤 Identity & Summary">
                            <div className="grid-2">
                                <InputField label="Full Name" value={formData.personal_info.name} onChange={v => updatePersonalInfo('name', v)} />
                                <InputField label="Professional Title" value={formData.personal_info.role || ''} onChange={v => updatePersonalInfo('role', v)} placeholder="e.g. Senior Software Engineer" />
                                <InputField label="Email" value={formData.personal_info.email} onChange={v => updatePersonalInfo('email', v)} />
                                <InputField label="Location" value={formData.personal_info.location} onChange={v => updatePersonalInfo('location', v)} />
                            </div>
                            <div className="input-group" style={{ marginTop: 12 }}>
                                <label>AI-Optimized Professional Summary</label>
                                <textarea 
                                    value={formData.personal_info.summary} 
                                    onChange={e => updatePersonalInfo('summary', e.target.value)} 
                                    style={{ minHeight: 120, fontSize: 14, lineHeight: 1.6 }}
                                />
                            </div>
                        </SectionCard>

                        {/* Experience */}
                        <SectionCard title="💼 Professional Experience" onAdd={() => addArrayItem('experience', { company: '', role: '', start_date: '', end_date: '', bullets: [''] })}>
                            {formData.experience.map((exp, i) => (
                                <div key={i} style={{ padding: 20, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 12, marginBottom: 16, position: 'relative' }}>
                                    <button onClick={() => removeArrayItem('experience', i)} style={{ position: 'absolute', top: 12, right: 12, color: 'var(--error)', background: 'none', border: 'none', cursor: 'pointer' }}>✕</button>
                                    <div className="grid-2">
                                        <InputField label="Company" value={exp.company} onChange={v => updateArrayItem('experience', i, 'company', v)} />
                                        <InputField label="Role" value={exp.role} onChange={v => updateArrayItem('experience', i, 'role', v)} />
                                    </div>
                                    <div style={{ marginTop: 16 }}>
                                        <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10, display: 'block' }}>Key Achievements (AI Optimized)</label>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                            {exp.bullets?.map((bullet, bi) => (
                                                <div key={bi} style={{ display: 'flex', gap: 10 }}>
                                                    <span style={{ marginTop: 10, color: 'var(--accent-primary)' }}>•</span>
                                                    <textarea 
                                                        value={bullet} 
                                                        onChange={e => {
                                                            const newBullets = [...exp.bullets];
                                                            newBullets[bi] = e.target.value;
                                                            updateArrayItem('experience', i, 'bullets', newBullets);
                                                        }} 
                                                        style={{ flex: 1, minHeight: 40, padding: '8px 12px', background: 'var(--bg-input)' }}
                                                    />
                                                    <button onClick={() => {
                                                        const newBullets = exp.bullets.filter((_, j) => j !== bi);
                                                        updateArrayItem('experience', i, 'bullets', newBullets);
                                                    }} style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer' }}>✕</button>
                                                </div>
                                            ))}
                                        </div>
                                        <button onClick={() => {
                                            const newBullets = [...(exp.bullets || []), ''];
                                            updateArrayItem('experience', i, 'bullets', newBullets);
                                        }} className="btn btn-sm btn-outline" style={{ marginTop: 12 }}>+ Add Achievement</button>
                                    </div>
                                </div>
                            ))}
                        </SectionCard>

                        {/* Skills */}
                        <SectionCard title="🛠️ Skills & Expertise">
                            {formData.skills.map((skillGroup, i) => (
                                <div key={i} style={{ marginBottom: 16 }}>
                                    <InputField label="Category" value={skillGroup.category} onChange={v => updateArrayItem('skills', i, 'category', v)} />
                                    <div style={{ marginTop: 8 }}>
                                        <textarea 
                                            value={skillGroup.items.join(', ')} 
                                            onChange={e => {
                                                const items = e.target.value.split(',').map(s => s.trim());
                                                updateArrayItem('skills', i, 'items', items);
                                            }}
                                            placeholder="Skill 1, Skill 2, Skill 3..."
                                            style={{ minHeight: 60 }}
                                        />
                                        <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Separate skills with commas</p>
                                    </div>
                                </div>
                            ))}
                        </SectionCard>
                    </div>

                    <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 40, padding: '20px', borderTop: '1px solid var(--border)' }}>
                        {editCount < 10 && (
                            <button onClick={() => handleRefine(formData)} className="btn btn-secondary btn-lg" disabled={loading} style={{ minWidth: 200 }}>
                                {loading ? '🤖 Refining...' : `🔄 AI Refine (${10 - editCount} Left)`}
                            </button>
                        )}
                        <button onClick={() => setStage('payment')} className="btn btn-primary btn-lg" style={{ minWidth: 200, boxShadow: '0 4px 14px 0 rgba(108, 92, 231, 0.39)' }}>
                            Finalize & Verify →
                        </button>
                    </div>
                </div>
            )}

            {/* ═══ STAGE: PAYMENT ═══ */}
            {stage === 'payment' && (
                <div className="animate-fadeInUp" style={{ textAlign: 'center', maxWidth: 500, margin: '0 auto' }}>
                    <div style={{ fontSize: 64, marginBottom: 16 }}>💳</div>
                    <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 8 }}>Almost There!</h2>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: 32 }}>Pay ₹50 to unlock premium AI generation + ATS verification</p>

                    <div className="card" style={{ marginBottom: 24, textAlign: 'left' }}>
                        <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>What you'll get:</h3>
                        <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {[
                                '⚡ Claude 3.5 Sonnet premium generation',
                                '✅ GPT-4o ATS Judge verification',
                                '📊 Detailed ATS score breakdown',
                                '📄 PDF, DOCX & TXT download',
                                '🏆 ATS-Verified badge',
                            ].map((item, i) => (
                                <li key={i} style={{ fontSize: 14 }}>{item}</li>
                            ))}
                        </ul>
                    </div>

                    <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                        <button onClick={() => setStage('editing')} className="btn btn-secondary">← Back to Edit</button>
                        <button onClick={handlePayment} className="btn btn-primary btn-lg" disabled={loading}>
                            {loading ? 'Processing...' : 'Pay ₹50 →'}
                        </button>
                    </div>

                    {/* Dev Mode Bypass */}
                    <div style={{ marginTop: 24, padding: 12, border: '1px dashed rgba(255,255,255,0.1)', borderRadius: 8 }}>
                        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>🛠️ Developer Tools:</p>
                        <button 
                            onClick={() => {
                                setStage('finalizing');
                                handleFinalize();
                            }} 
                            style={{ 
                                background: 'none', 
                                border: '1px solid var(--accent-primary)', 
                                color: 'var(--accent-primary)', 
                                padding: '6px 12px', 
                                borderRadius: 4, 
                                fontSize: 12,
                                cursor: 'pointer'
                            }}
                        >
                            Skip Payment & Generate (Test Mode Only)
                        </button>
                    </div>
                </div>
            )}

            {/* ═══ STAGE: FINALIZING ═══ */}
            {stage === 'finalizing' && (
                <div className="animate-fadeInUp" style={{ textAlign: 'center', padding: '60px 0' }}>
                    <div className="animate-pulse" style={{ fontSize: 64, marginBottom: 24 }}>⚡</div>
                    <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 8 }}>Generating Your Premium Resume...</h2>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: 32 }}>Claude 3.5 Sonnet is crafting your resume, then GPT-4o will verify ATS compliance.</p>
                    <div className="loading-shimmer" style={{ height: 4, borderRadius: 2, maxWidth: 300, margin: '0 auto' }} />
                </div>
            )}

            {/* ═══ STAGE: RESULTS ═══ */}
            {stage === 'results' && finalResult && (
                <div className="animate-fadeInUp">
                    <div style={{ textAlign: 'center', marginBottom: 32 }}>
                        <div style={{ fontSize: 64, marginBottom: 12 }}>
                            {finalResult.is_ats_approved ? '🏆' : '📊'}
                        </div>
                        <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 8 }}>
                            {finalResult.is_ats_approved ? 'ATS Verified! ✅' : 'Resume Generated'}
                        </h2>

                        {/* ATS Score Gauge */}
                        <div style={{ display: 'inline-block', position: 'relative', margin: '0 auto 24px' }}>
                            <svg width="160" height="160" viewBox="0 0 160 160">
                                <circle cx="80" cy="80" r="70" fill="none" stroke="var(--border)" strokeWidth="12" />
                                <circle
                                    cx="80" cy="80" r="70" fill="none"
                                    stroke={finalResult.ats_score >= 95 ? 'var(--success)' : finalResult.ats_score >= 75 ? 'var(--warning)' : 'var(--error)'}
                                    strokeWidth="12"
                                    strokeDasharray={`${(finalResult.ats_score / 100) * 440} 440`}
                                    strokeLinecap="round"
                                    transform="rotate(-90 80 80)"
                                    style={{ transition: 'stroke-dasharray 1s ease' }}
                                />
                            </svg>
                            <div style={{
                                position: 'absolute',
                                top: '50%',
                                left: '50%',
                                transform: 'translate(-50%, -50%)',
                                textAlign: 'center',
                            }}>
                                <div style={{ fontSize: 36, fontWeight: 900 }}>{Math.round(finalResult.ats_score)}</div>
                                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>ATS Score</div>
                            </div>
                        </div>
                    </div>

                    {/* Score Breakdown */}
                    {finalResult.ats_report?.breakdown && (
                        <div className="card" style={{ marginBottom: 24 }}>
                            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>📊 Score Breakdown</h3>
                            {Object.entries(finalResult.ats_report.breakdown).map(([key, val]) => (
                                <div key={key} style={{ marginBottom: 12 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                                        <span style={{ fontSize: 14, textTransform: 'capitalize' }}>{key.replace(/_/g, ' ')}</span>
                                        <span style={{ fontSize: 14, fontWeight: 600 }}>{val.score}/{val.max}</span>
                                    </div>
                                    <div style={{ height: 6, background: 'var(--border)', borderRadius: 3 }}>
                                        <div style={{
                                            height: '100%',
                                            width: `${(val.score / val.max) * 100}%`,
                                            background: val.score / val.max >= 0.8 ? 'var(--success)' : 'var(--warning)',
                                            borderRadius: 3,
                                            transition: 'width 0.5s ease',
                                        }} />
                                    </div>
                                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{val.details}</p>
                                </div>
                            ))}
                        </div>
                    )}

                    <button onClick={() => setStage('download')} className="btn btn-primary btn-lg" style={{ display: 'block', margin: '0 auto' }}>
                        Download Your Resume →
                    </button>
                </div>
            )}

            {/* ═══ STAGE: DOWNLOAD ═══ */}
            {stage === 'download' && (
                <div className="animate-fadeInUp" style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 64, marginBottom: 16 }}>📥</div>
                    <h2 style={{ fontSize: 28, fontWeight: 800, marginBottom: 8 }}>Download Your ATS-Verified Resume</h2>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: 40 }}>Choose your preferred format</p>

                    <div className="grid-3" style={{ maxWidth: 600, margin: '0 auto' }}>
                        <div className="card" style={{ cursor: 'pointer', textAlign: 'center', padding: 24 }} onClick={() => handleDownload('pdf')}>
                            <div style={{ fontSize: 32, marginBottom: 8 }}>📕</div>
                            <h3 style={{ fontSize: 16, fontWeight: 700 }}>PDF</h3>
                            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Best for submitting</p>
                        </div>
                        <div className="card" style={{ cursor: 'pointer', textAlign: 'center', padding: 24 }} onClick={() => handleDownload('docx')}>
                            <div style={{ fontSize: 32, marginBottom: 8 }}>📘</div>
                            <h3 style={{ fontSize: 16, fontWeight: 700 }}>DOCX</h3>
                            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Best for editing</p>
                        </div>
                        <div className="card" style={{ cursor: 'pointer', textAlign: 'center', padding: 24 }} onClick={() => handleDownload('txt')}>
                            <div style={{ fontSize: 32, marginBottom: 8 }}>📝</div>
                            <h3 style={{ fontSize: 16, fontWeight: 700 }}>TXT</h3>
                            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Plain text</p>
                        </div>
                    </div>

                    <div style={{ marginTop: 32 }}>
                        <button onClick={() => setStage('results')} className="btn btn-secondary">← Back to Results</button>
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── Reusable Components ───

function SectionCard({ title, children, onAdd }) {
    return (
        <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700 }}>{title}</h3>
                {onAdd && (
                    <button onClick={onAdd} className="btn btn-sm btn-outline">+ Add</button>
                )}
            </div>
            {children}
        </div>
    );
}

function InputField({ label, value, onChange, placeholder }) {
    return (
        <div className="input-group">
            <label>{label}</label>
            <input type="text" value={value || ''} onChange={e => onChange(e.target.value)} placeholder={placeholder || label} />
        </div>
    );
}

function SuggestionsView({ suggestions }) {
    const renderChange = (original, suggested, type) => {
        if (type === 'added' || !original) {
            return (
                <div style={{ padding: '12px', background: 'rgba(34,197,94,0.1)', borderLeft: '4px solid var(--success)', borderRadius: '4px', marginBottom: '8px' }}>
                    <div style={{ fontSize: '10px', color: 'var(--success)', fontWeight: 800, textTransform: 'uppercase', marginBottom: '4px' }}>Added</div>
                    <div style={{ fontSize: '14px', color: 'var(--text-primary)' }}>{suggested}</div>
                </div>
            );
        }
        return (
            <div style={{ padding: '12px', background: 'rgba(234,179,8,0.05)', borderLeft: '4px solid var(--warning)', borderRadius: '4px', marginBottom: '8px' }}>
                <div style={{ fontSize: '10px', color: 'var(--warning)', fontWeight: 800, textTransform: 'uppercase', marginBottom: '4px' }}>Improved Phrasing</div>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', textDecoration: 'line-through', marginBottom: '4px' }}>{original}</div>
                <div style={{ fontSize: '14px', color: 'var(--text-primary)', fontWeight: 500 }}>{suggested}</div>
            </div>
        );
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Summary */}
            {suggestions.personal_info?.summary && (
                <div className="card">
                    <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px' }}>👤 Professional Summary</h3>
                    {renderChange(
                        suggestions.personal_info.summary.original,
                        suggestions.personal_info.summary.suggested,
                        suggestions.personal_info.summary.change_type
                    )}
                </div>
            )}

            {/* Experience */}
            {Array.isArray(suggestions.experience) && suggestions.experience.map((exp, i) => (
                <div key={i} className="card">
                    <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '4px' }}>💼 {exp.company}</h3>
                    <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginBottom: '16px' }}>{exp.role}</p>
                    
                    {Array.isArray(exp.bullets) && exp.bullets.map((b, bi) => renderChange(b.original, b.suggested, b.change_type))}
                    {Array.isArray(exp.new_bullets) && exp.new_bullets.map((nb, nbi) => renderChange('', nb.suggested, 'added'))}
                </div>
            ))}

            {/* Skills */}
            {Array.isArray(suggestions.skills) && suggestions.skills.length > 0 && (
                <div className="card">
                    <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px' }}>🛠️ Skills & Keywords</h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {suggestions.skills.map((skill, i) => (
                            <span key={i} style={{ 
                                padding: '4px 12px', 
                                background: 'rgba(108,92,231,0.1)', 
                                border: '1px solid var(--accent-primary)', 
                                color: 'var(--accent-primary)', 
                                borderRadius: '20px', 
                                fontSize: '12px' 
                            }}>
                                {typeof skill === 'string' ? skill : (skill.suggested || skill.name || JSON.stringify(skill))}
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* Overall Tips */}
            {Array.isArray(suggestions.overall_tips) && suggestions.overall_tips.length > 0 && (
                <div className="card" style={{ background: 'rgba(59,130,246,0.05)', borderColor: 'rgba(59,130,246,0.2)' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '12px', color: 'var(--info)' }}>💡 Expert Strategy Tips</h3>
                    <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {suggestions.overall_tips.map((tip, i) => (
                            <li key={i} style={{ fontSize: '14px', color: 'var(--text-secondary)', display: 'flex', gap: '10px' }}>
                                <span style={{ color: 'var(--info)' }}>•</span> {tip}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
