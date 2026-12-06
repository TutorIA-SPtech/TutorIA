import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0D14',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between', 
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#131620',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  timerBadge: {
    backgroundColor: '#131620',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  timerText: {
    color: '#8B94F7',
    fontSize: 12,
    fontWeight: 'bold',
  },
  progressTrack: {
    height: 4,
    backgroundColor: '#202538',
    borderRadius: 2,
    marginBottom: 32,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#9FA8FF',
    borderRadius: 2,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#2D274A',
    backgroundColor: 'rgba(45, 39, 74, 0.3)',
    marginBottom: 24,
  },
  categoryText: {
    color: '#9FA8FF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  questionText: {
    marginBottom: 24,
  },
  optionsContainer: {
    gap: 10,
    marginBottom: 32,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#131620',
    borderWidth: 1,
    borderColor: '#202538',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  optionCardSelected: {
    backgroundColor: 'rgba(159, 168, 255, 0.08)',
    borderColor: '#9FA8FF',
  },
  optionLetterCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#5C668A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  optionLetterCircleSelected: {
    backgroundColor: '#9FA8FF',
    borderColor: '#9FA8FF',
  },
  optionLetterText: {
    color: '#8A91A6',
    fontSize: 12,
    fontWeight: 'bold',
  },
  optionLetterTextSelected: {
    color: '#0A0D14',
  },
  optionText: {
    color: '#E0E3EB',
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
    fontWeight: '500',
    paddingTop: 3,
  },
  optionTextSelected: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  footer: {
    marginTop: 'auto',
    gap: 16,
  },
  primaryButton: {
    backgroundColor: '#9FA8FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderRadius: 20,
  },
  primaryButtonDisabled: {
    backgroundColor: '#131620',
  },
  primaryButtonText: {
    color: '#0A0D14',
    fontSize: 16,
    fontWeight: 'bold',
  },
  primaryButtonTextDisabled: {
    color: '#5C668A',
  },
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#202538',
  },
  secondaryButtonText: {
    color: '#E0E3EB',
    fontSize: 16,
    fontWeight: 'bold',
  }
});